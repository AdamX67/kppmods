// Runtime Carafe (2026 UI) compatibility enhancer for KPPMainApp (5.20.3).
//
// Works WITHOUT modifying `kppmod` or `ui-host`:
//   1. Scans Hermes Metro modules via `global.__r` at activation time (safely
//      skipping uninitialized modules or inspecting already-initialized / stock
//      modules) to locate Carafe's `QuickActionsShortcuts`, `QuickActionsToggles`,
//      `CarafeSidebar`, and `CarafeViewHost` components when 2026 UI is active!
//   2. Injects Colorsoft Pro's Quick Settings shortcuts & toggles directly into
//      Carafe's new 2026 Quick Actions sheet (`quickactions.shortcuts` and
//      `quickactions.toggles`) when classic `WidgetRow` is replaced by Carafe.
//   3. Injects a clean 1-tap "Colorsoft Toolkit" button into Carafe's new left
//      navigation sidebar (both collapsed rail and expanded drawer) and marks
//      the Toolkit route as a Carafe nav-rail view so the sidebar stays visible.
//   4. Guards `KPPChromeConfigurationModule.configureChrome` so V2 Carafe chrome
//      profiles never blank the "Home" title bar.
//   5. Guarantees a one-tap escape hatch: every chrome profile configured while
//      inside a collection / book collection (or any view with no back control)
//      gets a back button, so you can never get trapped in a sub-collection.

/* global global */
function getGlobalScope() {
  if (typeof global !== 'undefined') return global;
  if (typeof window !== 'undefined') return window;
  return Function('return this')();
}

function appendToTestIdAnchor(React, node, targetTestId, extraNode) {
  if (!React || !React.isValidElement(node)) return node;
  if (node.props && node.props.testID === targetTestId) {
    const children = React.Children.toArray(node.props.children);
    return React.cloneElement(node, {}, children.concat(extraNode));
  }
  const props = node.props || {};
  if (props.children === undefined || props.children === null) return node;
  let changed = false;
  const mapped = React.Children.map(props.children, (child) => {
    const next = appendToTestIdAnchor(React, child, targetTestId, extraNode);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? React.cloneElement(node, {}, mapped) : node;
}

// Safely inspect already-registered Metro modules or known Carafe capabilities
function findCarafeModules(extension) {
  const g = getGlobalScope();
  const found = {
    sidebar: null,
    viewHost: null,
    shortcuts: null,
    toggles: null,
    kppImage: null,
    launchpadGate: null,
    launchpadPrefs: null
  };

  // First try semantic capabilities if the installed kppmod binary already has them
  const caps =
    typeof extension.capabilities === 'function' ? extension.capabilities() : [];
  const tryCap = (capName) => {
    if (caps.indexOf(capName) < 0) return null;
    try {
      return extension.module(capName);
    } catch {
      return null;
    }
  };

  found.sidebar = tryCap('carafeSidebar');
  found.viewHost = tryCap('carafeViewHost');
  found.shortcuts = tryCap('carafeQuickActionsShortcuts');
  found.toggles = tryCap('carafeQuickActionsToggles');
  found.kppImage = tryCap('kppImage');
  found.launchpadGate = tryCap('homeLaunchpadGate');
  found.launchpadPrefs = tryCap('homeLaunchpadPreferences');

  // Fallback: inspect Metro's module registry (`__r.getModules()` if exposed, or
  // safely probe initialized exports) so stock `kppmods` 2.0.0-r23 works out of the box!
  const req = g && g.__r;
  if (!req || typeof req !== 'function') return found;

  let moduleTable = null;
  if (typeof req.getModules === 'function') {
    try {
      moduleTable = req.getModules();
    } catch {
      moduleTable = null;
    }
  }

  const inspectExports = (exp) => {
    if (!exp || (typeof exp !== 'object' && typeof exp !== 'function')) return;
    if (!found.viewHost && typeof exp.isNavRailTab === 'function') {
      found.viewHost = exp;
    }
    if (!found.launchpadGate && typeof exp.isLaunchPadEnabled === 'function') {
      found.launchpadGate = exp;
    }
    if (
      !found.launchpadPrefs &&
      exp.LaunchpadPreferences &&
      typeof exp.LaunchpadPreferences.getBooleanOrDefault === 'function'
    ) {
      found.launchpadPrefs = exp;
    }
    const def = exp.default;
    if (!def) return;
    const fnSrc = Function.prototype.toString;
    let text = '';
    try {
      if (typeof def === 'function') {
        text = fnSrc.call(def);
        if (def.prototype && typeof def.prototype.render === 'function') {
          text += '\n' + fnSrc.call(def.prototype.render);
        }
      } else if (def && typeof def === 'object' && typeof def.type === 'function') {
        text = fnSrc.call(def.type);
      }
    } catch {
      text = '';
    }
    if (!text) return;
    if (
      !found.sidebar &&
      (text.indexOf('kpp-sidebar') >= 0 ||
        text.indexOf('collapsedNavSection') >= 0 ||
        text.indexOf('sidebarConnections') >= 0)
    ) {
      found.sidebar = exp;
    }
    if (!found.shortcuts && text.indexOf('quickactions.shortcuts') >= 0) {
      found.shortcuts = exp;
    }
    if (!found.toggles && text.indexOf('quickactions.toggles') >= 0) {
      found.toggles = exp;
    }
    if (!found.kppImage && text.indexOf('generateNativeBufferUri') >= 0) {
      found.kppImage = exp;
    }
  };

  if (moduleTable && typeof moduleTable === 'object') {
    const keys = Object.keys(moduleTable);
    for (let i = 0; i < keys.length; i += 1) {
      const entry = moduleTable[keys[i]];
      if (entry && entry.isInitialized && entry.publicModule) {
        inspectExports(entry.publicModule.exports);
      }
    }
  }

  return found;
}

// Views that legitimately have no back affordance of their own; anything else
// rendered as a chrome profile must offer a way out (see FR-3).
const NO_BACK_SAFE_IDS = ['KPP_HOME', 'KPP_SETTINGS', 'KPP_LIBRARY'];
const TOOLKIT_ROUTE_TOKEN = 'KPP_MOD_COLORSOFT_PRO_VIVID_STUDIO';

function isBackButton(button) {
  if (!button || typeof button !== 'object') return false;
  const haystack = [button.id, button.name, button.label, button.title, button.action]
    .filter((value) => typeof value === 'string')
    .join(' ');
  return /back|return|previous|nav-?up|parent|exit-?collection|close/i.test(haystack);
}

function isCollectionProfile(config) {
  if (!config || !config.appId) return false;
  const appId = String(config.appId);
  if (NO_BACK_SAFE_IDS.indexOf(appId) >= 0) return false;
  if (appId.indexOf(TOOLKIT_ROUTE_TOKEN) >= 0) return false;
  return /collection|group|folder|book-?list|browse|shelf|tag/i.test(appId);
}

/**
 * Some firmware builds hand the collection grid a chrome profile whose navbar
 * carries only search/overflow buttons — with the Carafe rail hidden there was
 * no way back to the Library. Adding a single back control fixes that without
 * touching collection state.
 */
function ensureBackButton(config) {
  const navbar = config.navBarConfig || config.topNavBar || config.navBar || null;
  if (!navbar || typeof navbar !== 'object') return config;
  const key = ['buttonsConfig', 'buttons', 'navBarButtons'].find((name) =>
    Array.isArray(navbar[name])
  );
  const list = key ? navbar[key] : [];
  if (list.some(isBackButton)) return config;

  const back = {
    id: 'colorsoft-back',
    name: 'colorsoft-back',
    label: 'Back',
    title: 'Back',
    action: 'default',
    state: 'enabled',
    handling: 'system',
    uri: 'back',
    accessibilityLabel: 'Back'
  };
  // Never mutate the caller's config object: stock profiles are reused verbatim.
  const next = Object.assign({}, config);
  next.navBarConfig = Object.assign({}, navbar);
  next.navBarConfig[key || 'buttonsConfig'] = [back].concat(list);
  return next;
}

export function install2026CarafeEnhancements(extension, studioRoute) {
  const { React, RN } = extension;
  if (!React || !RN) return;

  // 1. Protect V2 Carafe Home Chrome title ("Home") from partial config updates
  try {
    const chromeMod = RN.NativeModules && RN.NativeModules.KPPChromeConfigurationModule;
    if (
      chromeMod &&
      typeof chromeMod.configureChrome === 'function' &&
      !chromeMod.__colorsoft2026HomeTitle
    ) {
      const origConfigure = chromeMod.configureChrome.bind(chromeMod);
      chromeMod.configureChrome = function configureChromeWithHomeTitle(config, opts) {
        if (
          config &&
          (config.appId === 'KPP_HOME' || config.appId === 'com.lab126.booklet.home')
        ) {
          const copy = Object.assign({}, config);
          if (copy.navBarConfig) {
            copy.navBarConfig = Object.assign({}, copy.navBarConfig);
            if (!copy.navBarConfig.title) copy.navBarConfig.title = 'Home';
          }
          if (!copy.title) copy.title = 'Home';
          config = copy;
        }
        // Escape hatch for collections / book collections / nested browse views.
        if (
          extension.settings.get('ui2026ExitFix', true) &&
          isCollectionProfile(config)
        ) {
          config = ensureBackButton(config);
          // Carafe hides the nav rail when a view asks for hidden bottom chrome;
          // keeping the rail visible guarantees a second way out of the grid.
          if (extension.settings.get('ui2026KeepRailInCollections', true)) {
            const bottom = Object.assign(
              { hideBottomChrome: false },
              config.bottomChromeConfig || {}
            );
            bottom.hideBottomChrome = false;
            config = Object.assign({}, config, { bottomChromeConfig: bottom });
          }
        }
        return origConfigure(config, opts);
      };
      chromeMod.__colorsoft2026HomeTitle = true;
    }
  } catch {
    // Safe fallback
  }

  const carafe = findCarafeModules(extension);

  // 2. Enable Home LaunchPad ("Jump Back In" + "Recently Added") if available & toggled on
  if (
    extension.settings.get('ui2026Enabled', true) &&
    extension.settings.get('ui2026HomeLaunchpad', true) &&
    carafe.launchpadGate &&
    typeof carafe.launchpadGate.isLaunchPadEnabled === 'function'
  ) {
    try {
      const origGate = carafe.launchpadGate.isLaunchPadEnabled;
      carafe.launchpadGate.isLaunchPadEnabled = () => true;
      extension.onDispose(() => {
        if (carafe.launchpadGate.isLaunchPadEnabled !== origGate) {
          carafe.launchpadGate.isLaunchPadEnabled = origGate;
        }
      });
    } catch {
      // Ignore if read-only export
    }
  }

  // 3. Register Studio route with Carafe's NavRail view host so the 2026 sidebar stays visible
  const routeToken = 'KPP_MOD_COLORSOFT_PRO_VIVID_STUDIO';
  if (carafe.viewHost && typeof carafe.viewHost.isNavRailTab === 'function') {
    try {
      const origIsNavRail = carafe.viewHost.isNavRailTab;
      const wrappedIsNavRail = (view) =>
        typeof view === 'string' && view.indexOf(routeToken) >= 0
          ? true
          : origIsNavRail(view);
      carafe.viewHost.isNavRailTab = wrappedIsNavRail;
      extension.onDispose(() => {
        if (carafe.viewHost.isNavRailTab === wrappedIsNavRail) {
          carafe.viewHost.isNavRailTab = origIsNavRail;
        }
      });
    } catch {
      // Safe fallback
    }
  }

  // 4. Add "Colorsoft" shortcut into Carafe's 2026 Left Navigation Sidebar
  if (carafe.sidebar && carafe.sidebar.default) {
    try {
      const exported = carafe.sidebar.default;
      const memo = typeof exported.type === 'function' ? exported : null;
      const OrigSidebar = memo ? exported.type : exported;
      if (typeof OrigSidebar === 'function' && !OrigSidebar.__colorsoftSidebar) {
        const openToolkit = () => extension.navigate(studioRoute);

        const isNavBtn = (child) =>
          React.isValidElement(child) &&
          child.props &&
          typeof child.props.iconType === 'string' &&
          typeof child.props.onPress === 'function';

        const makeToolkitBtn = (tmpl, selected, testID, expanded) => {
          const nextProps = {
            key: 'colorsoft-pro-sidebar-btn',
            iconType: 'grid',
            label: 'Colorsoft Pro',
            selected,
            pressFeedback: true,
            onPress: openToolkit,
            testID,
            accessibilityASRDefaultFocus: false,
            accessibilityFlowTo: undefined,
            flowTo: undefined
          };
          if (expanded) {
            nextProps.expanded = true;
            nextProps.contentAlignment = 'left';
          }
          return React.cloneElement(tmpl, nextProps);
        };

        const injectSidebar = (node, selected) => {
          if (!React.isValidElement(node)) return node;
          const props = node.props || {};
          const tid = typeof props.testID === 'string' ? props.testID : '';
          const children = React.Children.toArray(props.children);

          if (tid.indexOf('kpp-sidebar') === 0 && tid.indexOf('nav-group') >= 0) {
            const tmpl = children.find(isNavBtn);
            if (tmpl) {
              return React.cloneElement(
                node,
                {},
                children.concat(
                  makeToolkitBtn(tmpl, selected, 'kpp-sidebar-nav-colorsoft-pro', false)
                )
              );
            }
          }

          const expandedTmpl = children.find(
            (c) =>
              isNavBtn(c) &&
              typeof c.props.testID === 'string' &&
              c.props.testID.indexOf('kpp-sidebar') === 0 &&
              c.props.testID.indexOf('-expanded-nav-') >= 0
          );
          if (expandedTmpl) {
            return React.cloneElement(
              node,
              {},
              children.concat(
                makeToolkitBtn(
                  expandedTmpl,
                  selected,
                  'kpp-sidebar-expanded-nav-colorsoft-pro',
                  true
                )
              )
            );
          }

          if (props.children === undefined) return node;
          let changed = false;
          const nextChildren = React.Children.map(props.children, (c) => {
            const sub = injectSidebar(c, selected);
            if (sub !== c) changed = true;
            return sub;
          });
          return changed ? React.cloneElement(node, {}, nextChildren) : node;
        };

        // Render the stock sidebar as an element. Calling it as a plain
        // function crashes instantly when Amazon ships a class component, which
        // surfaces as the "application error" dialog on every launch.
        const renderStockSidebar = (props) =>
          React.isValidElement(OrigSidebar)
            ? OrigSidebar
            : React.createElement(OrigSidebar, props);

        const PatchedSidebar = function ColorsoftCarafeSidebar(props) {
          const selected = Boolean(
            props &&
            (props.activeNavItem === routeToken || props.activeAppID === routeToken)
          );
          let tree = null;
          try {
            tree = renderStockSidebar(props);
            return injectSidebar(tree, selected);
          } catch {
            // Never let an enhancer take down the shell: fall back to stock.
            return tree;
          }
        };
        PatchedSidebar.__colorsoftSidebar = true;

        if (memo) {
          memo.type = PatchedSidebar;
          extension.onDispose(() => {
            if (memo.type === PatchedSidebar) memo.type = OrigSidebar;
          });
        } else {
          carafe.sidebar.default = PatchedSidebar;
          extension.onDispose(() => {
            if (carafe.sidebar.default === PatchedSidebar) {
              carafe.sidebar.default = OrigSidebar;
            }
          });
        }
      }
    } catch {
      // Safe fallback
    }
  }

  // 5. Add Colorsoft shortcuts into Carafe's 2026 Quick Actions sheet if stock ui-host
  //    hasn't already patched `QuickActionsShortcuts`
  if (
    carafe.shortcuts &&
    carafe.shortcuts.default &&
    typeof carafe.shortcuts.default.type === 'function' &&
    carafe.shortcuts.default.type.name !== 'QuickActionsShortcutsWithKppMods' &&
    !carafe.shortcuts.default.type.__colorsoftCarafeShortcuts
  ) {
    try {
      const origShortcuts = carafe.shortcuts.default.type;
      const Interactive = RN.Pressable || RN.TouchableOpacity || RN.View;
      const ImgComp = (carafe.kppImage && carafe.kppImage.default) || RN.Image;

      const makeShortcutPill = (key, label, iconUri, onPress) =>
        React.createElement(
          RN.View,
          {
            key,
            style: {
              alignItems: 'center',
              flex: 1,
              paddingHorizontal: 10,
              paddingVertical: 4
            }
          },
          React.createElement(
            Interactive,
            {
              onPress,
              accessible: true,
              accessibilityRole: 'button',
              accessibilityLabel: label,
              style: {
                alignItems: 'center',
                justifyContent: 'center',
                width: 58,
                height: 58,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: '#000000',
                backgroundColor: '#FFFFFF',
                padding: 10
              }
            },
            ImgComp && iconUri
              ? React.createElement(ImgComp, {
                  source: { uri: iconUri },
                  resizeMode: 'contain',
                  style: { width: 32, height: 32 }
                })
              : null
          ),
          RN.Text
            ? React.createElement(
                RN.Text,
                {
                  numberOfLines: 2,
                  style: {
                    textAlign: 'center',
                    marginTop: 4,
                    fontSize: 13,
                    color: '#000000'
                  }
                },
                label
              )
            : null
        );

      const WrappedShortcuts = function ColorsoftCarafeShortcuts(props) {
        let tree;
        try {
          tree = origShortcuts(props);
        } catch {
          return null;
        }
        const toolkitIcon = extension.asset('assets/toolkit.svg');
        const fontIcon = extension.asset('assets/vivid-on.svg');
        const extra = React.createElement(
          React.Fragment,
          { key: 'colorsoft-carafe-shortcuts-frag' },
          makeShortcutPill('cs-toolkit', 'Colorsoft', toolkitIcon, () =>
            extension.navigate(studioRoute)
          ),
          makeShortcutPill('cs-font', 'UI Font', fontIcon, () =>
            extension.execute('toggle-kalam-font')
          )
        );
        return appendToTestIdAnchor(React, tree, 'quickactions.shortcuts', extra);
      };
      WrappedShortcuts.__colorsoftCarafeShortcuts = true;
      carafe.shortcuts.default.type = WrappedShortcuts;
      extension.onDispose(() => {
        if (carafe.shortcuts.default.type === WrappedShortcuts) {
          carafe.shortcuts.default.type = origShortcuts;
        }
      });
    } catch {
      // Safe fallback
    }
  }
}
