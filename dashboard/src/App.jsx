export function App() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text-primary)',
      }}
    >
      <section className="card" style={{ maxWidth: 480, padding: '32px' }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 'var(--text-xl)' }}>
          TutorLink Admin Dashboard
        </h1>
        <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
          Initial project setup and folder structure initialized. Feature modules will be
          implemented in upcoming tasks.
        </p>
      </section>
    </main>
  );
}

export default App;
