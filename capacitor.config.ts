const config = {
  appId: 'com.saturdaysister.catteryjournal',
  appName: 'Cattery Journal',
  webDir: 'dist',
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
