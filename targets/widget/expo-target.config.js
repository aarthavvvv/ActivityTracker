/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'TempoWidget',
  displayName: 'Tempo',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  colors: {
    $accent: '#C9F76B',
    $widgetBackground: '#000000',
  },
  entitlements: {
    // Same group as the app (set in app.json). AltStore renames it per Apple ID at install.
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
