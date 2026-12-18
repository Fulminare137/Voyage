if (import.meta.env.DEV) {
  Promise.all([import('react'), import('react-dom/client'), import('agentation')])
    .then(([React, { createRoot }, { Agentation }]) => {
      const host = document.createElement('div');
      document.body.append(host);
      createRoot(host).render(React.createElement(Agentation, { appName: 'Voyage' }));
    });
}
