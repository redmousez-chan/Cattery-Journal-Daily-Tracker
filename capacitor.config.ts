const config = {
  appId: 'com.saturdaysister.catteryjournal',
  appName: 'Cattery Journal',
  webDir: 'dist',
  plugins: {
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false,
      },
    },
  },
};

export default config;
