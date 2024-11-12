const { Client, LocalAuth } = require('whatsapp-web.js');
const fs = require('fs');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');

// Configuração do Firebase
const serviceAccount = require('./firebase-adminsdk.json');
admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://painel-pedidos-333c2-default-rtdb.firebaseio.com"
});
const db = admin.database();

// Carregar mensagens e menu do JSON
const messages = JSON.parse(fs.readFileSync('messages.json', 'utf-8'));
const menu = JSON.parse(fs.readFileSync('menu.json', 'utf-8')).menu;

const app = express();
const PORT = 3000;
app.use(cors());
app.use(express.json());

const clientesRecebidos = new Set();
const pedidosAtivos = new Map();
const clientesNomes = new Map();
const clientesEnderecos = new Map();

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: false }
});

// Funções auxiliares
async function sendWithTyping(chat, message, delay = 2000) {
    await chat.sendStateTyping();
    setTimeout(async () => {
        await chat.clearState();
        await chat.sendMessage(message);
    }, delay);
}

// Função para enviar o cardápio
async function sendMenu(chat) {
    let menuMessage = '🍔 *Cardápio da Nossa Hamburgueria* 🍔\n\n📲 *Selecione o número do item que deseja pedir:*\n\n';
    menu.forEach(item => {
        menuMessage += `*${item.id}️⃣ ${item.name}* - R$ ${item.price.toFixed(2)}\n${item.description}\n\n`;
    });
    await sendWithTyping(chat, menuMessage);
}

// Função para calcular o total do pedido atual do cliente
function calcularTotalPedido(pedido) {
    return pedido.reduce((total, item) => total + (item.price * item.quantity), 0).toFixed(2);
}

// Função para enviar resumo do pedido e pedir confirmação
async function enviarResumoPedido(chat, pedido) {
    let resumo = '🧾 *Resumo do Pedido:* 🧾\n\n';
    pedido.forEach(item => {
        resumo += `*${item.name}* x${item.quantity} - R$ ${(item.price * item.quantity).toFixed(2)}\n`;
    });
    resumo += `\n💰 *Total*: R$ ${calcularTotalPedido(pedido)}\n\nDeseja confirmar o pedido? Responda "Confirmar".`;
    await sendWithTyping(chat, resumo);
}

// Função para enviar resumo do pedido e pedir confirmação
async function adicionarItemAoPedido(chat, clienteId, menuItem) {
    const pedidoAtual = pedidosAtivos.get(clienteId) || [];
    pedidoAtual.push({ ...menuItem, quantity: 1 });
    pedidosAtivos.set(clienteId, pedidoAtual);
    await sendWithTyping(chat, `Item *${menuItem.name}* adicionado ao pedido. Envie "Resumo" para ver o total.`);
}

// Função para gerar um ID de pedido exclusivo
async function gerarIdPedido() {
    const contadorRef = db.ref('contadorPedidos');
    const contador = (await contadorRef.once('value')).val() || 0;
    await contadorRef.set(contador + 1);
    return `pedido_${String(contador + 1).padStart(4, '0')}`;
}

// Função para salvar o pedido no Firebase
async function salvarPedidoNoFirebase(clienteId, nomeCliente, telefoneCliente, enderecoEntrega, pedido) {
    const telefoneFormatado = telefoneCliente.replace('@c.us', '');
    const pedidoId = await gerarIdPedido();
    const dataPedido = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });

    const novoPedido = {
        clienteId: `${nomeCliente}, ${telefoneFormatado}`,
        nomeCliente,
        telefoneCliente: telefoneFormatado,
        enderecoEntrega,
        status: "Pendente",
        itens: pedido,
        total: calcularTotalPedido(pedido),
        dataPedido
    };

    await db.ref('pedidos').child(pedidoId).set(novoPedido);
    console.log(`Pedido ${pedidoId} salvo com sucesso`);
    return { pedidoId, telefoneFormatado };
}

async function notificarClienteWhatsApp(telefone, mensagem) {
    await client.sendMessage(telefone + '@c.us', mensagem);
    console.log(`Notificação enviada para ${telefone}: ${mensagem}`);
}

// Rota para atualizar o status do pedido e notificar o cliente
app.post('/update-status', async (req, res) => {
    const { orderId, status, telefoneCliente } = req.body;
    if (!telefoneCliente) {
        return res.status(400).json({ success: false, error: 'Telefone do cliente é obrigatório' });
    }

    const mensagensStatus = {
        'Preparando': `Seu pedido #${orderId} está sendo preparado!`,
        'Concluído': `Seu pedido #${orderId} está pronto para entrega!`,
        'Saiu para a Entrega': `Seu pedido #${orderId} saiu para entrega!`
    };

    try {
        await notificarClienteWhatsApp(telefoneCliente, mensagensStatus[status]);
        res.status(200).json({ success: true, message: 'Status atualizado e notificação enviada' });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Erro ao enviar notificação' });
    }
});

// Responder às mensagens do cliente
async function handleClientMessage(msg) {
    const chat = await msg.getChat();
    const messageText = msg.body.trim();
    const clienteId = msg.from;

    if (!clientesRecebidos.has(clienteId)) {
        clientesRecebidos.add(clienteId);
        await sendWithTyping(chat, messages.welcome);
        setTimeout(() => sendMenu(chat), 4000);
        return;
    }

    if (['menu', 'cardápio'].includes(messageText.toLowerCase())) return sendMenu(chat);

    if (messageText.toLowerCase() === 'resumo') {
        const pedidoAtual = pedidosAtivos.get(clienteId);
        return pedidoAtual?.length > 0 ? enviarResumoPedido(chat, pedidoAtual) : sendWithTyping(chat, 'Seu pedido está vazio.');
    }

    const itemId = parseInt(messageText);
    const menuItem = menu.find(item => item.id === itemId);
    if (menuItem) return adicionarItemAoPedido(chat, clienteId, menuItem);

    if (messageText.toLowerCase() === 'confirmar') {
        const pedidoConfirmado = pedidosAtivos.get(clienteId);
        const nomeCliente = clientesNomes.get(clienteId);
        const enderecoEntrega = clientesEnderecos.get(clienteId);

        if (!pedidoConfirmado || pedidoConfirmado.length === 0) return sendWithTyping(chat, 'Seu pedido está vazio.');
        if (!nomeCliente) return sendWithTyping(chat, 'Envie seu nome para confirmar o pedido.');
        if (!enderecoEntrega) return sendWithTyping(chat, 'Envie o endereço de entrega para finalizar o pedido.');

        try {
            await salvarPedidoNoFirebase(clienteId, nomeCliente, clienteId, enderecoEntrega, pedidoConfirmado);
            pedidosAtivos.delete(clienteId);
            await sendWithTyping(chat, '✅ Pedido confirmado!');
            setTimeout(() => sendWithTyping(chat, messages.paymentMethods), 3000);
        } catch (error) {
            await sendWithTyping(chat, 'Erro ao confirmar seu pedido.');
        }
        return;
    }

    if (!clientesNomes.has(clienteId) && /^[a-záàâãéèêíïóôõöúçñ ]+$/i.test(messageText)) {
        clientesNomes.set(clienteId, messageText);
        await sendWithTyping(chat, `Obrigado, ${messageText}! Agora, envie o endereço de entrega.`);
        return;
    }

    if (clientesNomes.has(clienteId) && !clientesEnderecos.has(clienteId)) {
        clientesEnderecos.set(clienteId, messageText);
        await sendWithTyping(chat, 'Endereço salvo! Envie "Confirmar" para finalizar o pedido.');
        return;
    }

    await sendWithTyping(chat, 'Comando não reconhecido. Envie "menu" para ver as opções.');
}

app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
client.on('ready', () => console.log('Bot is ready'));
client.on('message', handleClientMessage);
client.initialize();
