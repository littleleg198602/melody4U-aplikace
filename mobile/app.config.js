// Keep preview installs separate from existing releases and development builds.
module.exports = ({ config }) => {
  if (process.env.M4U_PREVIEW !== '1') return config;
  return {
    ...config,
    name: 'Melody4U Test',
    scheme: 'melody4utest',
    newArchEnabled: false,
    androidStatusBar: {backgroundColor: '#11041f', barStyle: 'light-content'},
    android: {...config.android, package: 'com.melody4u.mobile.preview'},
  };
};
