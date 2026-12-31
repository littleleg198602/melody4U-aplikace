// Keep preview installs separate from existing releases and development builds.
module.exports = ({ config }) => {
  if (process.env.M4U_PREVIEW !== '1') return config;
  return {
    ...config,
    name: 'Melody4U 1.3 Test',
    scheme: 'melody4u12test',
    newArchEnabled: false,
    androidStatusBar: {backgroundColor: '#180528', barStyle: 'light-content'},
    android: {...config.android, package: 'com.melody4u.mobile.preview12'},
  };
};
