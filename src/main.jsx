import React from 'react';
import ReactDOM from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { theme } from './theme/theme';
import { AuthProvider } from './app/AuthProvider';
import Router from './app/router';
import ErrorBoundary from './app/ErrorBoundary';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './styles/global.css';
import './styles/DevTypographyPage.css';
import './styles/DevInterfacePreview.css';
import './styles/ReferenceCards.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MantineProvider theme={theme}>
      <Notifications />
      <AuthProvider>
        <ErrorBoundary>
          <Router />
        </ErrorBoundary>
      </AuthProvider>
    </MantineProvider>
  </React.StrictMode>,
);
