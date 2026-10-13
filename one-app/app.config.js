const { expo } = require('./app.json');

module.exports = () => {
  const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

  return {
    ...expo,
    plugins: [...(expo.plugins ?? []), 'expo-video'],
    android: {
      ...expo.android,
      config: googleMapsApiKey
        ? {
            ...expo.android?.config,
            googleMaps: { apiKey: googleMapsApiKey },
          }
        : expo.android?.config,
    },
  };
};