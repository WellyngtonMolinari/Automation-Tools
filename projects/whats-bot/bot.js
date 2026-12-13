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
const { menu, bebidas } = JSON.parse(fs.readFileSync('menu.json', 'utf-8'));

const qrcode = require('qrcode-terminal');


const app = express();
const PORT = 3000;
app.use(cors());
app.use(express.json());

const clientesRecebidos = new Set();
const pedidosAtivos = new Map();
const clientesNomes = new Map();
const clientesEnderecos = new Map();
const clientesUltimaMensagem = new Map();

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

// Funções auxiliares
async function sendWithTyping(chat, message, delay = 2000) {
    await chat.sendStateTyping();
    setTimeout(async () => {
        await chat.clearState();
        await chat.sendMessage(message);
    }, delay);
}

// Função para enviar o cardápio com categorias de Lanches e Bebidas
async function sendMenu(chat) {
    let menuMessage = '🍔 *Cardápio da Nossa Hamburgueria* 🍔\n\n';

    // Seção de Lanches
    menuMessage += '🍟 *Lanches:* 🍟\n\n';
    menu.forEach(item => {
        menuMessage += `*${item.id}* - ${item.name} - R$ ${item.price.toFixed(2)}\n${item.description}\n\n`;
    });

    // Linha separadora
    menuMessage += '━━━━━━━━━━━━━━━━\n\n';

    // Seção de Bebidas
    menuMessage += '🥤 *Bebidas:* 🥤\n\n';
    bebidas.forEach(item => {
        menuMessage += `*${item.id}* - ${item.name} - R$ ${item.price.toFixed(2)}\n${item.description}\n\n`;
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
    await sendWithTyping(chat, `Adicionado *${menuItem.name}* ao pedido. Envie "Resumo" para ver o total, ou continue adicionando mais.`);
}

// Função para gerar um ID de pedido exclusivo
async function gerarIdPedido() {
    const contadorRef = db.ref('contadorPedidos');
    const contador = (await contadorRef.once('value')).val() || 0;
    await contadorRef.set(contador + 1);
    return `pedido_${String(contador + 1).padStart(4, '0')}`;
}

// Função para salvar o pedido no Firebase
async function salvarPedidoNoFirebase(clienteId, nomeCliente, telefoneCliente, enderecoEntrega, pedido, metodoPagamento, precisaTroco) {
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
        dataPedido,
        metodoPagamento,
        precisaTroco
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
        'Preparando': `Seu pedido está na chapa! 🍔🔥 Logo ficará pronto!`,
        'Concluído': `Seu pedido está pronto! 🎒 Estamos separando para o entregador!`,
        'Saiu para a Entrega': `Pedido saindo! 🏍️💨 O entregador está a caminho!`,
        'Entregue': `Pedido entregue! 🎉 Obrigado pela preferência! Que tal nos seguir nas redes e avaliar nosso atendimento? Clique no link:`
    };

    try {
        await notificarClienteWhatsApp(telefoneCliente, mensagensStatus[status]);
        res.status(200).json({ success: true, message: 'Status atualizado e notificação enviada' });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Erro ao enviar notificação' });
    }
});

// Define mapas para armazenar método de pagamento, necessidade de troco e estados dos clientes
const clientesMetodosPagamento = new Map();
const clientesTroco = new Map();
const clientesEstado = new Map(); // novo: estado para controlar o fluxo de diálogo

// Função para normalizar texto (remover acentos e converter para minúsculas)
function normalizarTexto(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Função para lidar com mensagens do cliente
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

    // Responde ao pedido de menu ou resumo do pedido
    if (['menu', 'cardápio'].includes(normalizarTexto(messageText))) return sendMenu(chat);
    if (normalizarTexto(messageText) === 'resumo') {
        const pedidoAtual = pedidosAtivos.get(clienteId);
        return pedidoAtual?.length > 0 ? enviarResumoPedido(chat, pedidoAtual) : sendWithTyping(chat, 'Seu pedido está vazio.');
    }

    const itemId = parseInt(messageText);
    let menuItem = menu.find(item => item.id === itemId) || bebidas.find(item => item.id === itemId);

    // Adiciona item ao pedido caso não esteja em outro estado
    if (!clientesEstado.has(clienteId) && menuItem) {
        return adicionarItemAoPedido(chat, clienteId, menuItem);
    }

    // Inicia confirmação do pedido e solicita informações do cliente
    if (normalizarTexto(messageText) === 'confirmar') {
        if (!pedidosAtivos.get(clienteId)?.length) return sendWithTyping(chat, 'Seu pedido está vazio.');
        if (!clientesNomes.has(clienteId)) return sendWithTyping(chat, 'Envie seu nome para confirmar o pedido.');
        if (!clientesEnderecos.has(clienteId)) return sendWithTyping(chat, 'Envie o endereço de entrega.');

        // Solicita o método de pagamento
        await sendWithTyping(chat, 'Forma de pagamento:\n1️⃣. Pix\n2️⃣. Cartão\n3️⃣. Dinheiro');
        clientesEstado.set(clienteId, 'aguardando_pagamento');
        return;
    }

    // Verifica e processa a resposta para o método de pagamento
    if (clientesEstado.get(clienteId) === 'aguardando_pagamento') {
        const pagamentoOpcoes = { '1': 'Pix', '2': 'Cartão', '3': 'Dinheiro' };
        const metodoPagamento = pagamentoOpcoes[messageText];

        if (!metodoPagamento) {
            return await sendWithTyping(chat, 'Opção inválida. Digite 1, 2 ou 3 para selecionar o pagamento.');
        }

        clientesMetodosPagamento.set(clienteId, metodoPagamento);
        const pedidoAtual = pedidosAtivos.get(clienteId);
        const valorTotal = pedidoAtual.reduce((total, item) => total + item.preco * item.quantidade, 0).toFixed(2);

        if (metodoPagamento === 'Dinheiro') {
            await sendWithTyping(chat, 'Precisa de troco? Informe o quanto precisar');
            clientesEstado.set(clienteId, 'aguardando_troco');
        } else if (metodoPagamento === 'Pix') {
            const chavePix = 'sua.chave.pix@exemplo.com'; // Substitua pela sua chave Pix
            await sendWithTyping(chat, `Por favor, copie e cole a chave Pix abaixo para realizar o pagamento:\n\n${chavePix}\n\nValor total: R$ ${valorTotal}\n\nApós realizar o pagamento, envie o comprovante para finalizar o pedido.`);
            clientesEstado.set(clienteId, 'aguardando_comprovante');
        } else if (metodoPagamento === 'Cartão') {
            await sendWithTyping(chat, `O entregador vai levar a maquininha. Prepare o cartão. O valor total ficou em R$ ${valorTotal}.`);
            clientesEstado.delete(clienteId);
            await confirmarPedido(chat, clienteId);
        } else {
            clientesEstado.delete(clienteId);
            await confirmarPedido(chat, clienteId);
        }
        return;
    }

    // Aguarda o comprovante para Pix
    if (clientesEstado.get(clienteId) === 'aguardando_comprovante') {
        if (msg.hasMedia) {
            const media = await msg.downloadMedia();
            // Salva a mensagem para ser conferida e reagida
            clientesUltimaMensagem.set(clienteId, msg);

            await sendWithTyping(chat, 'Comprovante recebido! Aguardando nossa confirmação para finalizar o pedido.');
            clientesEstado.set(clienteId, 'aguardando_confirmacao_pix');
        } else {
            await sendWithTyping(chat, 'Por favor, envie uma imagem do comprovante de pagamento.');
        }
        return;
    }

    // Verifica confirmação manual para Pix
    if (clientesEstado.get(clienteId) === 'aguardando_confirmacao_pix') {
        const ultimaMensagem = clientesUltimaMensagem.get(clienteId);

        if (ultimaMensagem && ultimaMensagem.id.id === msg.id.id) {
            if (msg.hasReaction) {
                // Se a mensagem recebeu uma reação, confirma o pedido
                await sendWithTyping(chat, 'Pagamento confirmado! Seu pedido será finalizado.');
                clientesEstado.delete(clienteId);
                clientesUltimaMensagem.delete(clienteId);
                await confirmarPedido(chat, clienteId);
            } else {
                await sendWithTyping(chat, 'Reaja à mensagem com um 👍 ou ✅ para confirmar o pagamento.');
            }
        }
        return;
    }

    // Processa a resposta sobre troco, se necessário
    if (clientesEstado.get(clienteId) === 'aguardando_troco') {
        const resposta = normalizarTexto(messageText);
        if (resposta.includes('nao')) {
            clientesTroco.set(clienteId, 'Não precisa de troco');
        } else {
            const valorTroco = parseFloat(messageText.replace(/[^0-9,.]/g, '').replace(',', '.'));
            if (isNaN(valorTroco)) return await sendWithTyping(chat, 'Por favor, informe um valor numérico para o troco.');

            clientesTroco.set(clienteId, `Troco para R$ ${valorTroco.toFixed(2)}`);
        }

        clientesEstado.delete(clienteId);
        await confirmarPedido(chat, clienteId);
        return;
    }

    // Salva o nome e endereço do cliente, se solicitado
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

// Função auxiliar para confirmar o pedido
async function confirmarPedido(chat, clienteId) {
    const pedidoConfirmado = pedidosAtivos.get(clienteId);
    const nomeCliente = clientesNomes.get(clienteId);
    const enderecoEntrega = clientesEnderecos.get(clienteId);
    const metodoPagamento = clientesMetodosPagamento.get(clienteId);
    const precisaTroco = clientesTroco.get(clienteId) || "Não";

    try {
        await salvarPedidoNoFirebase(clienteId, nomeCliente, clienteId, enderecoEntrega, pedidoConfirmado, metodoPagamento, precisaTroco);
        pedidosAtivos.delete(clienteId);
        clientesMetodosPagamento.delete(clienteId);
        clientesTroco.delete(clienteId);
        await sendWithTyping(chat, '✅ Pedido confirmado! ⏰ Tempo estimado para entrega: 30-40 minutos.');
    } catch (error) {
        await sendWithTyping(chat, 'Erro ao confirmar seu pedido.');
    }
}

app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
client.on('ready', () => console.log('Bot is ready'));
client.on('message', handleClientMessage);
client.on('message_reaction', async (reaction) => {
    try {
        // Tenta buscar a mensagem associada à reação
        const msg = await client.getMessageById(reaction.msgId._serialized);

        if (!msg) {
            console.error('Mensagem associada à reação não foi encontrada:', reaction.msgId._serialized);
            return;
        }

        console.log('Mensagem associada à reação encontrada:', msg.body);

        const clienteId = msg.from;
        // console.log(`Reação foi de: ${clienteId}`);

        // Verifica o estado do cliente
        if (clientesEstado.get(clienteId) === 'aguardando_confirmacao_pix') {
            const chat = await msg.getChat();

            // Processa apenas reações válidas
            if (['👍', '✅'].includes(reaction.reaction)) {
                await sendWithTyping(chat, 'Certinho! Obrigado!');

                // Atualiza o estado do cliente
                clientesEstado.delete(clienteId);
                clientesUltimaMensagem.delete(clienteId);

                // Finaliza o pedido
                await confirmarPedido(chat, clienteId);
                // console.log(`Pedido confirmado para o cliente: ${clienteId}`);
            } else {
                await sendWithTyping(chat, 'Por favor, use uma reação válida como 👍 ou ✅ para confirmar o pagamento.');
            }
        }
    } catch (error) {
        console.error('Erro ao processar reação:', error);
    }
});

client.initialize();

// Exibir o QR Code no console
client.on('qr', (qr) => {
    console.log('QR Code recebido! Escaneie com o WhatsApp:');
    qrcode.generate(qr, { small: true }); // Renderiza o QR Code no console
});