// Child processes run without inheriting the runtime's preloads.
#include "process.hpp"
#include "child-process.hpp"
#include <boost/asio/read.hpp>
#include <chrono>
#include <csignal>
#include <stdexcept>
#include <sys/wait.h>

namespace kppmods {
namespace {
// Upstart and `kppmod` must never be able to hang a restart forever: a daemon
// that inherits a pipe or wedges on LIPC used to block the whole reload, which
// is what makes "Restart UI" appear to fail on the device.
struct WaitResult {
    bool exited = false;
    int status = 0;
};

pid_t childPid(const process::bp::process &child) {
    return static_cast<pid_t>(child.id());
}

WaitResult waitBounded(process::bp::process &child, int timeoutSeconds) {
    const auto deadline =
        std::chrono::steady_clock::now() + std::chrono::seconds(timeoutSeconds);
    for (;;) {
        if (!child.running()) {
            return {true, 0};
        }
        if (std::chrono::steady_clock::now() >= deadline) {
            return {false, 0};
        }
        usleep(20000);
    }
}

void killHard(process::bp::process &child) {
    const pid_t pid = childPid(child);
    if (pid > 1) {
        // Spawned children lead their own process group: take the whole tree.
        kill(-pid, SIGKILL);
        kill(pid, SIGKILL);
    }
}

void finish(process::bp::process &child) {
    try {
        boost::system::error_code error;
        child.wait(error);
    } catch (...) {
        // The child may already be reaped; the caller only needs a decision.
    }
}
} // namespace

int runCommand(const std::vector<std::string> &args, int timeoutSeconds) {
    process::asio::io_context context;
    auto child = process::spawn(context, args);
    const auto result = waitBounded(child, timeoutSeconds > 0 ? timeoutSeconds : 30);
    if (!result.exited) {
        killHard(child);
        finish(child);
        throw std::runtime_error("Command timed out: " +
                                 (args.empty() ? std::string("(empty)") : args.front()));
    }
    return process::exitCode(child);
}

std::string captureCommand(const std::vector<std::string> &args, int timeoutSeconds) {
    process::asio::io_context context;
    process::asio::readable_pipe output(context);
    auto child = process::spawn(context, args, {{}, output, {}});
    std::string text;
    boost::system::error_code error;
    // Bounded read: a daemon that keeps the write end open would otherwise
    // block the reload forever.
    auto timer = std::make_shared<process::asio::steady_timer>(context);
    timer->expires_after(std::chrono::seconds(timeoutSeconds > 0 ? timeoutSeconds : 30));
    bool timedOut = false;
    timer->async_wait([&](const boost::system::error_code &ec) {
        if (!ec) {
            timedOut = true;
            output.close();
        }
    });
    process::asio::read(output, process::asio::dynamic_buffer(text), error);
    timer->cancel();
    if (timedOut) {
        killHard(child);
        finish(child);
        return text;
    }
    if (error != process::asio::error::eof) {
        // A daemon holding the pipe open must not block the caller forever.
        killHard(child);
        finish(child);
        return text;
    }
    const auto result = waitBounded(child, timeoutSeconds > 0 ? timeoutSeconds : 30);
    if (!result.exited) {
        killHard(child);
        finish(child);
        return text;
    }
    return text;
}
} // namespace kppmods
