import { AuthProvider } from './providers/AuthContext';
import { ToastProvider } from './providers/ToastContext';
import { AppRouter } from './router/AppRouter';

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppRouter />
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
