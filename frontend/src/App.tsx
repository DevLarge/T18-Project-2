import { useEffect, useState } from 'react';

function App() {
  const [message, setMessage] = useState('Loading PostgreSQL greeting…');

  useEffect(() => {
    async function loadGreeting() {
      try {
        const response = await fetch('/api/hello');

        if (!response.ok) {
          throw new Error('Greeting request failed');
        }

        setMessage(await response.text());
      } catch {
        setMessage(
          'Could not reach PostgreSQL. Check that the backend and database are running.',
        );
      }
    }

    void loadGreeting();
  }, []);

  return (
    <main>
      <pre role="status">{message}</pre>
    </main>
  );
}

export default App;
