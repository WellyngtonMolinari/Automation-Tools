const { Client, LocalAuth } = require('whatsapp-web.js');
const fs = require('fs');

// Carregar mensagens e menu do JSON
const messages = JSON.parse(fs.readFileSync('messages.json', 'utf-8'));
const menu = JSON.parse(fs.readFileSync('menu.json', 'utf-8')).menu;

// Armazena a lista de clientes que já receberam a mensagem de boas-vindas
const clientesRecebidos = new Set();
const pedidosAtivos = new Map();

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: false }
});

// Função para simular digitação e envio de mensagem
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
    resumo += `\n💰 *Total*: R$ ${calcularTotalPedido(pedido)}\n\nDeseja confirmar o pedido? Responda "Confirmar" para finalizar ou "Adicionar" para incluir mais itens.`;
    await sendWithTyping(chat, resumo);
}

// Função para adicionar um item ao pedido do cliente com quantidade padrão de 1
async function adicionarItemAoPedido(chat, clienteId, menuItem) {
    const pedidoAtual = pedidosAtivos.get(clienteId) || [];
    pedidoAtual.push({ ...menuItem, quantity: 1 });
    pedidosAtivos.set(clienteId, pedidoAtual);

    await sendWithTyping(chat, `Item *${menuItem.name}* adicionado ao pedido.\nDigite "Resumo" para ver o total ou continue enviando o número do item para adicionar mais.`);
}

// Função para atualizar a quantidade de um item no pedido na fase de confirmação
function atualizarQuantidadeItem(pedido, itemId, quantidade) {
    const item = pedido.find(item => item.id === itemId);
    if (item) item.quantity = quantidade;
}

// Função para responder às mensagens do cliente
async function handleClientMessage(msg) {
    const chat = await msg.getChat();
    const messageText = msg.body.toLowerCase().trim();
    const clienteId = msg.from;

    // Verifica se é a primeira mensagem do cliente e envia boas-vindas e cardápio
    if (!clientesRecebidos.has(clienteId)) {
        clientesRecebidos.add(clienteId);
        await sendWithTyping(chat, messages.welcome);
        setTimeout(() => sendMenu(chat), 4000);
        return;
    }

    // Comando para exibir o cardápio
    if (['menu', 'cardápio'].includes(messageText)) {
        await sendMenu(chat);
        return;
    }

    // Comando para ver o resumo do pedido
    if (messageText === 'resumo') {
        const pedidoAtual = pedidosAtivos.get(clienteId);
        if (pedidoAtual && pedidoAtual.length > 0) {
            await enviarResumoPedido(chat, pedidoAtual);
        } else {
            await sendWithTyping(chat, 'Seu pedido está vazio. Envie o número do item para adicionar algo ao pedido.');
        }
        return;
    }

    // Verifica se a mensagem é um número correspondente a um item do cardápio
    const itemId = parseInt(messageText);
    const menuItem = menu.find(item => item.id === itemId);

    if (menuItem) {
        await adicionarItemAoPedido(chat, clienteId, menuItem);
        return;
    }

    // Processa resposta de confirmação ou cancelamento
    switch (messageText) {
        case 'confirmar':
            const pedidoConfirmado = pedidosAtivos.get(clienteId);
            if (pedidoConfirmado && pedidoConfirmado.length > 0) {
                pedidosAtivos.delete(clienteId); // Limpa o pedido após a confirmação
                await sendWithTyping(chat, '✅ Pedido confirmado! Estamos preparando seu pedido.');
                setTimeout(() => sendWithTyping(chat, messages.paymentMethods), 3000);
            } else {
                await sendWithTyping(chat, 'Seu pedido está vazio. Adicione itens antes de confirmar.');
            }
            break;

        case 'adicionar':
            await sendWithTyping(chat, 'Por favor, envie o número do item para adicionar ao pedido.');
            break;

        case 'cancelar':
            pedidosAtivos.delete(clienteId); // Cancela o pedido
            await sendWithTyping(chat, '🚫 Pedido cancelado. Caso deseje fazer outro pedido, envie o número do item.');
            break;

        default:
            // Verifica se a entrada é para ajustar quantidade na etapa de confirmação
            if (messageText.startsWith('quantidade')) {
                const [_, idTexto, qtdTexto] = messageText.split(' ');
                const id = parseInt(idTexto);
                const quantidade = parseInt(qtdTexto);

                const pedidoAtual = pedidosAtivos.get(clienteId);
                if (pedidoAtual && !isNaN(id) && !isNaN(quantidade) && quantidade > 0) {
                    atualizarQuantidadeItem(pedidoAtual, id, quantidade);
                    await sendWithTyping(chat, `Quantidade do item ${id} atualizada para ${quantidade}. Digite "Resumo" para ver o total atualizado ou "Confirmar" para finalizar.`);
                } else {
                    await sendWithTyping(chat, 'Formato inválido. Para ajustar a quantidade, use "Quantidade [ID] [Quantidade]", por exemplo, "Quantidade 1 2".');
                }
            } else {
                // Mensagem padrão para entrada não reconhecida
                await sendWithTyping(chat, 'Desculpe, não entendi. Envie o número do item para pedir ou "menu" para ver o cardápio.');
            }
    }
}

// Inicialização e eventos do cliente
client.on('ready', () => console.log('Bot is ready'));
client.on('message', handleClientMessage);
client.initialize();
