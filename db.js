// Connexion MySQL / MariaDB + mise à jour automatique du schéma (sans effacer vos données)
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'broadcast_chat',
    charset: 'utf8mb4',
    timezone: 'Z',
    waitForConnections: true,
    connectionLimit: 10,
    // Base en ligne (ex. Aiven) : DB_SSL=true et DB_SSL_CA = contenu du certificat
    ssl: process.env.DB_SSL === 'true'
        ? { ca: process.env.DB_SSL_CA || undefined }
        : undefined
});

// Toutes les dates sont enregistrées en UTC ; le navigateur les affiche à l'heure locale
pool.pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"));

async function column(table, name) {
    const [rows] = await pool.query(
        `SELECT DATA_TYPE AS type, IS_NULLABLE AS nullable FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, name]
    );
    return rows[0];
}

async function addColumn(table, name, definition) {
    if (await column(table, name)) return false;
    await pool.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    console.log(`Base de données : colonne ${table}.${name} ajoutée`);
    return true;
}

async function initDatabase() {
    await pool.query(`CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) NOT NULL,
        email VARCHAR(190) NOT NULL UNIQUE,
        password_hash VARCHAR(100) NOT NULL,
        bio VARCHAR(180) NULL,
        avatar_color VARCHAR(20) NOT NULL DEFAULT '#008069',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4`);

    await pool.query(`CREATE TABLE IF NOT EXISTS conversations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        type VARCHAR(10) NOT NULL,
        title VARCHAR(100) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4`);

    await pool.query(`CREATE TABLE IF NOT EXISTS conversation_members (
        conversation_id INT NOT NULL,
        user_id INT NOT NULL,
        PRIMARY KEY (conversation_id, user_id)
    )`);

    await pool.query(`CREATE TABLE IF NOT EXISTS messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        conversation_id INT NOT NULL,
        sender_id INT NOT NULL,
        msg_type VARCHAR(10) NOT NULL DEFAULT 'text',
        content TEXT NULL,
        file_name VARCHAR(255) NULL,
        file_mime VARCHAR(100) NULL,
        file_data LONGTEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_conv (conversation_id, id)
    ) CHARACTER SET utf8mb4`);

    await pool.query(`CREATE TABLE IF NOT EXISTS contacts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        requester_id INT NOT NULL,
        addressee_id INT NOT NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_contact (requester_id, addressee_id)
    ) CHARACTER SET utf8mb4`);

    // --- Mise à niveau d'une base existante ---
    await addColumn('users', 'full_name', 'VARCHAR(100) NULL');
    await addColumn('users', 'bio', 'VARCHAR(180) NULL');
    await addColumn('users', 'avatar_color', "VARCHAR(20) NOT NULL DEFAULT '#008069'");
    await addColumn('conversations', 'description', 'VARCHAR(255) NULL');
    await addColumn('conversations', 'created_by', 'INT NULL');
    await addColumn('conversation_members', 'role', "VARCHAR(10) NOT NULL DEFAULT 'member'");
    await addColumn('messages', 'file_name', 'VARCHAR(255) NULL');
    await addColumn('messages', 'file_mime', 'VARCHAR(100) NULL');
    await addColumn('messages', 'file_data', 'LONGTEXT NULL');
    await addColumn('users', 'last_seen', 'DATETIME NULL');
    const newDelivered = await addColumn('conversation_members', 'last_delivered_id', 'INT NOT NULL DEFAULT 0');
    const newRead = await addColumn('conversation_members', 'last_read_id', 'INT NOT NULL DEFAULT 0');

    // L'ancien historique est considéré comme lu (sinon tout apparaîtrait « non lu »)
    if (newDelivered || newRead) {
        await pool.query(`UPDATE conversation_members cm SET
            last_delivered_id = (SELECT COALESCE(MAX(id), 0) FROM messages m WHERE m.conversation_id = cm.conversation_id),
            last_read_id = (SELECT COALESCE(MAX(id), 0) FROM messages m WHERE m.conversation_id = cm.conversation_id)`);
    }

    // Le type « call » (journal d'appels) doit être accepté, même si la colonne était un ENUM
    const msgType = await column('messages', 'msg_type');
    if (msgType.type !== 'varchar') {
        await pool.query("ALTER TABLE messages MODIFY msg_type VARCHAR(10) NOT NULL DEFAULT 'text'");
    }
    const fileData = await column('messages', 'file_data');
    if (fileData && fileData.type !== 'longtext') {
        await pool.query('ALTER TABLE messages MODIFY file_data LONGTEXT NULL');
    }

    // Le Groupe Général existe une seule fois et contient tous les utilisateurs
    const findGroup = () => pool.query(
        "SELECT id FROM conversations WHERE type = 'group' AND title = 'Groupe Général' ORDER BY id LIMIT 1"
    );
    let [groups] = await findGroup();
    if (!groups.length) {
        await pool.query("INSERT INTO conversations (type, title) VALUES ('group', 'Groupe Général')");
        [groups] = await findGroup();
    }
    await pool.query(
        `INSERT IGNORE INTO conversation_members (conversation_id, user_id)
         SELECT ?, id FROM users`,
        [groups[0].id]
    );
}

module.exports = { pool, initDatabase };
