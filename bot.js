const { Client, LocalAuth } = require('whatsapp-web.js');
const fs = require('fs');
const admin = require('firebase-admin');

// Inicialize o Firebase com suas credenciais
const serviceAccount = require('./firebase-adminsdk.json');
admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://painel-pedidos-333c2-default-rtdb.firebaseio.com"
});
const db = admin.database();

db.ref('teste_conexao').set({ teste: 'conexao' })
    .then(() => console.log('Teste de conexão com o Firebase bem-sucedido'))
    .catch(error => console.error('Erro ao testar conexão com o Firebase:', error));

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
    if (!pedido || pedido.length === 0) return 0;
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

// Função para gerar um ID de pedido exclusivo
async function gerarIdPedido() {
    const contadorRef = db.ref('contadorPedidos');
    const snapshot = await contadorRef.once('value');
    const contador = snapshot.val() || 0;
    await contadorRef.set(contador + 1);
    return `pedido_${String(contador + 1).padStart(4, '0')}`; // formata com 4 dígitos
}

// Função para salvar o pedido no Firebase
async function salvarPedidoNoFirebase(clienteId, nomeCliente, telefoneCliente, enderecoEntrega, pedido) {
    try {
        // Remover o sufixo "@c.us" do telefone do cliente antes de salvar
        const telefoneFormatado = telefoneCliente.replace('@c.us', '');

        // Sanitizar o clienteId para remover caracteres não permitidos
        const sanitizedClienteId = clienteId.replace(/[.#$\[\]]/g, '_'); // Substitui caracteres não permitidos por "_"
        
        // Gerar o ID do pedido com o clienteId sanitizado
        const pedidoId = await gerarIdPedido();
        
        // Obter data e hora atuais formatadas
        const data = new Date();
        const dia = String(data.getDate()).padStart(2, '0');
        const mes = String(data.getMonth() + 1).padStart(2, '0'); // Janeiro é 0!
        const ano = data.getFullYear();
        const horas = String(data.getHours()).padStart(2, '0');
        const minutos = String(data.getMinutes()).padStart(2, '0');

        // Formato desejado: "d/m/a às hh:mmh"
        const dataPedido = `${dia}/${mes}/${ano} às ${horas}:${minutos}h`;

        const ref = db.ref('pedidos').child(pedidoId);
        const novoPedido = {
            clienteId: `${nomeCliente}, ${telefoneFormatado}`,
            nomeCliente: nomeCliente,
            telefoneCliente: telefoneFormatado,
            enderecoEntrega: enderecoEntrega,
            status: "Pendente", // Status inicial
            itens: pedido,
            total: calcularTotalPedido(pedido),
            dataPedido: dataPedido // Adiciona a data/hora do pedido
        };
        
        await ref.set(novoPedido);
        console.log(`Pedido ${pedidoId} salvo com sucesso`);
        return pedidoId;
    } catch (error) {
        console.error('Erro ao salvar pedido no Firebase:', error.message, error.stack);
        throw error; // Rethrow para capturar o erro em handleClientMessage
    }
}

// Armazena o nome e o endereço dos clientes com base no clienteId
const clientesNomes = new Map();
const clientesEnderecos = new Map();

// Função para responder às mensagens do cliente
async function handleClientMessage(msg) {
    const chat = await msg.getChat();
    const messageText = msg.body.trim();
    const clienteId = msg.from;

    console.log(`Mensagem recebida de ${clienteId}: ${messageText}`);
    
    // Verifica se é a primeira mensagem do cliente e envia boas-vindas e cardápio
    if (!clientesRecebidos.has(clienteId)) {
        clientesRecebidos.add(clienteId);
        await sendWithTyping(chat, messages.welcome);
        setTimeout(() => sendMenu(chat), 4000);
        return;
    }

    // Comando para exibir o cardápio
    if (['menu', 'cardápio'].includes(messageText.toLowerCase())) {
        await sendMenu(chat);
        return;
    }

    // Comando para ver o resumo do pedido
    if (messageText.toLowerCase() === 'resumo') {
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

    // Solicita o nome do cliente caso ele tente confirmar o pedido sem ter fornecido o nome
    if (messageText.toLowerCase() === 'confirmar') {
        const pedidoConfirmado = pedidosAtivos.get(clienteId);

        if (!clientesNomes.has(clienteId)) {
            await sendWithTyping(chat, 'Por favor, envie seu nome para prosseguir com a confirmação do pedido.');
            return;
        }

        if (!clientesEnderecos.has(clienteId)) {
            await sendWithTyping(chat, 'Por favor, envie o endereço de entrega para finalizar o pedido.');
            return;
        }

        if (pedidoConfirmado && pedidoConfirmado.length > 0) {
            const nomeCliente = clientesNomes.get(clienteId);
            const telefoneCliente = clienteId;
            const enderecoEntrega = clientesEnderecos.get(clienteId);

            try {
                // Passa todas as informações para salvar o pedido
                await salvarPedidoNoFirebase(clienteId, nomeCliente, telefoneCliente, enderecoEntrega, pedidoConfirmado);
                pedidosAtivos.delete(clienteId); // Limpa o pedido após a confirmação
                await sendWithTyping(chat, '✅ Pedido confirmado! Estamos preparando seu pedido.');
                setTimeout(() => sendWithTyping(chat, messages.paymentMethods), 3000);
            } catch (error) {
                console.error('Erro ao confirmar pedido:', error);
                await sendWithTyping(chat, 'Houve um erro ao confirmar seu pedido. Por favor, tente novamente.');
            }
        } else {
            await sendWithTyping(chat, 'Seu pedido está vazio. Adicione itens antes de confirmar.');
        }
        return;
    }

    // Salva o nome do cliente caso ele o tenha fornecido
    if (!clientesNomes.has(clienteId) && /^[a-záàâãéèêíïóôõöúçñ ]+$/i.test(messageText)) {
        clientesNomes.set(clienteId, messageText);
        await sendWithTyping(chat, `Obrigado, ${messageText}! Agora, por favor, envie o endereço de entrega para continuar.`);
        return;
    }

    // Salva o endereço do cliente caso ele o tenha fornecido após o nome
    if (clientesNomes.has(clienteId) && !clientesEnderecos.has(clienteId)) {
        clientesEnderecos.set(clienteId, messageText);
        await sendWithTyping(chat, 'Endereço salvo! Agora você pode confirmar seu pedido enviando "Confirmar".');
        return;
    }

    // Processa resposta padrão
    await sendWithTyping(chat, 'Desculpe, não entendi. Envie o número do item para pedir ou "menu" para ver o cardápio.');
}

// Inicialização e eventos do cliente
client.on('ready', () => console.log('Bot is ready'));
client.on('message', handleClientMessage);
client.initialize();
