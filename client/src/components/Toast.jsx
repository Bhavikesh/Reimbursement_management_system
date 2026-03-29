import { Toaster } from 'react-hot-toast';

export default function Toast() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 3000,
        style: {
          background: '#1e2535',
          color: '#e8eaf2',
          border: '1px solid #2a3245',
          borderRadius: '12px',
          fontSize: '14px',
          fontFamily: "'DM Sans', sans-serif",
        },
        success: {
          iconTheme: { primary: '#2ecc8a', secondary: '#1e2535' },
        },
        error: {
          iconTheme: { primary: '#e8533a', secondary: '#1e2535' },
        },
      }}
    />
  );
}
