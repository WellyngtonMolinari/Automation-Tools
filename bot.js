const { Client, LocalAuth, Buttons } = require('whatsapp-web.js');
const fs = require('fs');

// Carregar mensagens e menu do JSON
const messages = JSON.parse(fs.readFileSync('messages.json', 'utf-8'));
const menu = JSON.parse(fs.readFileSync('menu.json', 'utf-8')).menu;

// Armazena a lista de clientes que já receberam a mensagem de boas-vindas
const clientesRecebidos = new Set();

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: false }
});

// Função para simular digitação
async function sendWithTyping(chat, message, delay = 2000) {
    await chat.sendStateTyping();
    setTimeout(async () => {
        await chat.clearState();
        chat.sendMessage(message);
    }, delay);
}

client.on('ready', () => {
    console.log('Bot is ready');
});

client.on('message', async msg => {
    const chat = await msg.getChat();

    // Verifica se é a primeira mensagem do cliente
    if (!clientesRecebidos.has(msg.from)) {
        clientesRecebidos.add(msg.from);

        // Envia mensagem de boas-vindas e cardápio
        await sendWithTyping(chat, messages.welcome, 2000);
        setTimeout(async () => {
            await sendMenu(chat);
        }, 4000);
    }

    if (msg.body.toLowerCase() === 'menu' || msg.body.toLowerCase() === 'cardápio') {
        // Envia o cardápio completo se solicitado
        await sendMenu(chat);
    } else {
        // Verificar se a mensagem é um número que corresponde a um item do cardápio
        const itemId = parseInt(msg.body);
        const menuItem = menu.find(item => item.id === itemId);

        if (menuItem) {
            // Envia detalhes do item e opções de confirmação
            const itemMessage = `*${menuItem.name}*\nR$ ${menuItem.price.toFixed(2)}\n${menuItem.description}\n\nDeseja confirmar o pedido deste item?`;
            const confirmButtons = new Buttons(itemMessage, [
                { body: 'Sim' },
                { body: 'Cancelar' }
            ], 'Confirmação de Pedido', 'Escolha uma opção:');
            
            await chat.sendStateTyping();
            setTimeout(async () => {
                await chat.clearState();
                await client.sendMessage(msg.from, confirmButtons);
            }, 2000);
        } else if (msg.body.toLowerCase() === 'sim') {
            // Confirmar o pedido e solicitar detalhes de pagamento
            await sendWithTyping(chat, '✅ Pedido confirmado! Estamos preparando seu pedido.', 2000);
            setTimeout(async () => {
                await sendWithTyping(chat, messages.paymentMethods, 2000);
            }, 3000);
        } else if (msg.body.toLowerCase() === 'cancelar') {
            // Cancelar pedido
            await sendWithTyping(chat, '🚫 Pedido cancelado. Caso deseje fazer outro pedido, envie o número do item.', 2000);
        } else {
            // Mensagem padrão caso a entrada não seja reconhecida
            await sendWithTyping(chat, 'Desculpe, não entendi. Envie o número do item para pedir ou "menu" para ver o cardápio.', 2000);
        }
    }
});

// Função para enviar o cardápio
async function sendMenu(chat) {
    let menuMessage = '🍔 *Cardápio da Nossa Hamburgueria* 🍔\n\n📲 *Selecione o número do item que deseja pedir:*\n\n';
    menu.forEach(item => {
        menuMessage += `*${item.id}️⃣ ${item.name}* - R$ ${item.price.toFixed(2)}\n${item.description}\n\n`;
    });
    await sendWithTyping(chat, menuMessage, 2000);
}

client.initialize();
