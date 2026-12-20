#pragma once
#include <string>
#include <vector>
namespace kppmods {
// Bounded helpers: a wedged Upstart or daemon must never block a reload.
int runCommand(const std::vector<std::string> &args, int timeoutSeconds = 30);
std::string captureCommand(const std::vector<std::string> &args,
                           int timeoutSeconds = 30);
} // namespace kppmods
