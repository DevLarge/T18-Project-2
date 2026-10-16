const express = require('express');
const db = require('./db'); // SQL driver that connects to PostgreSQL database on port 5432. Dev machine needs postgre installed to run the backend.
const app = express();
const port = 3001;

/*
  Generell "hei" som viser at SQL kjører med en try-catch.
*/
app.get('/', async (req, res) => {
  try {
    const { rows: [info] } = await db.query(
      'SELECT current_database() AS database, current_user AS username, now() AS time'
    );
    res.type('text').send(
      `Hello from PostgreSQL!\nDatabase: ${info.database}\nUser: ${info.username}\nServer time: ${info.time.toISOString()}\n`
    );
  } catch (error) {
    console.error('Database query failed:', error.message);
    res.status(503).type('text').send('Database unavailable\n');
  }
});

// db.query('SELECT 1')
//   .then(() => {
//     app.listen(port, () => {
//       console.log(`Database connected. Backend listening on port ${port}`);
//     });
//   })
//   .catch((error) => {
//     console.error('Database connection failed:', error.message);
//     process.exit(1);
//   });
