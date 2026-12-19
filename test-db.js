
require('dotenv').config();

const mysql = require('mysql2/promise');

async function testConnection() {
    let connection;

    try {
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            ssl: process.env.DB_SSL === 'true'
                ? {}
                : undefined
        });

        console.log('Connexion à TiDB réussie !');

        const [rows] = await connection.query(
            'SELECT VERSION() AS version, DATABASE() AS database_name'
        );

        console.log(rows);

    } catch (error) {
        console.error('Échec de connexion :');
        console.error(error.code || error.message);

    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

testConnection();
