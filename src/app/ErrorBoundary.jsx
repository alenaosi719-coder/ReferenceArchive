import { Component } from 'react';

/**
 * Простой Error Boundary для перехвата ошибок рендеринга.
 * Без него любая неперехваченная ошибка крашит всё приложение до чёрного экрана.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary] Поймана ошибка рендеринга:', error);
    console.error('[ErrorBoundary] Component stack:', errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            backgroundColor: '#0a0a0c',
            color: '#e0e0e0',
            padding: 32,
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <p style={{ fontSize: 16, marginBottom: 12, color: '#ff6b6b' }}>
            Что-то пошло не так
          </p>
          <p style={{ fontSize: 13, color: '#999', maxWidth: 500, textAlign: 'center' }}>
            {this.state.error?.message || 'Неизвестная ошибка'}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{
              marginTop: 16,
              padding: '8px 16px',
              backgroundColor: '#1a1a2e',
              color: '#e0e0e0',
              border: '1px solid #333',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Перезагрузить страницу
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
