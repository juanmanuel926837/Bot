const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const axios = require('axios');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');

    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true,
        logger: require('pino')({ level: 'silent' })
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
        if (!text) return;

        const chatId = msg.key.remoteJid;

        try {
            // Llamada a la API de Grok
            const response = await axios.post('https://api.x.ai/v1/chat/completions', {
                model: "grok-beta", // O el modelo actual disponible
                messages: [
                    { role: "system", content: "Eres Grok, una IA bromista y directa." },
                    { role: "user", content: text }
                ]
            }, {
                headers: {
                    'Authorization': `AQUI MI API KEY`,
                    'Content-Type': 'application/json'
                }
            });

            const reply = response.data.choices[0].message.content;
            await sock.sendMessage(chatId, { text: reply });

        } catch (error) {
            console.error("Error con Grok:", error);
        }
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('Conexión establecida con éxito');
        }
    });
}

startBot();
