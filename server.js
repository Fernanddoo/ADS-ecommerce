const express = require('express');
const { PrismaClient, OrderStatus } = require('@prisma/client');

const prisma = new PrismaClient();
const app = express();

app.use(express.json());

// --- ROTAS DE CLIENTES ---

// GET /clientes: Retorna todos os clientes
app.get('/clientes', async (req, res) => {
  try {
    const clients = await prisma.client.findMany();
    res.status(200).json(clients)
  } catch (error) {
    res.status(500).json({ error: "Não foi possível encontrar clientes." });
  }
})

// POST /clientes: Cadastra um novo cliente.
app.post('/clientes', async (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: 'Nome e email são obrigatórios.' });
  }
  try {
    const newClient = await prisma.client.create({
      data: { name, email },
    });
    res.status(201).json(newClient);
  } catch (error) {
    if (error.code === 'P2002') { // Erro de violação de constraint única (email)
      return res.status(409).json({ error: 'Email já cadastrado.' });
    }
    res.status(500).json({ error: 'Não foi possível cadastrar o cliente.' });
  }
});

// GET /clientes/:id/pedidos: Busca todos os pedidos de um cliente.
app.get('/clientes/:id/pedidos', async (req, res) => {
  const { id } = req.params;
  try {
    const orders = await prisma.order.findMany({
      where: {
        clientId: parseInt(id, 10),
      },
      include: {
        orderProducts: {
          include: {
            product: true,
          },
        },
      },
    });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Não foi possível buscar os pedidos do cliente.' });
  }
});

// --- ROTAS DE PRODUTOS ---

// GET /produtos: Lista todos os produtos disponíveis.
app.get('/produtos', async (req, res) => {  
  try {
    const products = await prisma.product.findMany();
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ error: 'Não foi possível buscar os produtos.' });
  }
});

// GET /produtos/:id: Busca um produto pelo ID.
app.get('/produtos/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const product = await prisma.product.findUnique({ where: { id: parseInt(id) } });
    if (!product) {
      return res.status(404).json({ error: 'Produto não encontrado.' });
    }
    res.status(200).json(product);
  } catch (error) {
    res.status(500).json({ error: 'Não foi possível buscar o produto.' });
  }
});


// POST /produtos: Adiciona um novo produto.
app.post('/produtos', async (req, res) => {
  try {
    const { name, price, stock } = req.body;
    const newProduct = await prisma.product.create({
      data: { name, price, stock },
    });
    res.status(201).json(newProduct);
  } catch (error) {
    res.status(500).json({ error: 'Não foi possível criar o produto.' });
  }
});

// PUT /produtos/:id: Atualiza um produto.
app.put('/produtos/:id', async (req, res) => {
  const { id } = req.params;
  const { name, price } = req.body;

  // Impede a atualização do estoque por esta rota
  if (req.body.stock !== undefined) {
    return res.status(400).json({ error: 'O estoque não pode ser atualizado por esta rota. Use o endpoint específico.' });
  }

  try {
    const updatedProduct = await prisma.product.update({
      where: { id: parseInt(id, 10) },
      data: { name, price },
    });
    res.status(200).json(updatedProduct);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Produto não encontrado.' });
    }
    res.status(500).json({ error: 'Não foi possível atualizar o produto.' });
  }
});

// POST /produtos/:id/estoque: Adiciona estoque a um produto.
app.post('/produtos/:id/estoque', async (req, res) => {
    const { id } = req.params;
    const { amount } = req.body;

    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
        return res.status(400).json({ error: 'A quantidade de estoque a ser adicionada deve ser um número inteiro positivo.' });
    }

    try {
        const updatedProduct = await prisma.product.update({
            where: { id: parseInt(id, 10) },
            data: {
                stock: {
                    increment: amount,
                },
            },
        });
        res.status(200).json({ message: 'Estoque atualizado com sucesso.', product: updatedProduct });
    } catch (error) {
        if (error.code === 'P2025') {
            return res.status(404).json({ error: 'Produto não encontrado.' });
        }
        res.status(500).json({ error: 'Não foi possível atualizar o estoque do produto.' });
    }
});

// DELETE /produtos/:id Deleta o produto específico pelo ID.
app.delete('/produtos/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.product.delete({ where: { id: parseInt(id, 10) } });
    res.status(204).send(); // No Content
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Produto não encontrado.' });
    }
    res.status(500).json({ error: 'Não foi possível deletar o produto.' });
  }
});

// --- ROTAS DE PEDIDOS ---

// GET /pedidos: Lista todos os pedidos.
app.get('/pedidos', async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        client: true,
        orderProducts: {
          include: {
            product: true,
          },
        },
      },
    });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ error: 'Não foi possível buscar os pedidos.' });
  }
});

// GET /pedidos/:id: Busca um pedido pelo ID.
app.get('/pedidos/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const order = await prisma.order.findUnique({
            where: { id: parseInt(id, 10) },
            include: {
                client: true,
                orderProducts: {
                    include: {
                        product: true,
                    },
                },
                payments: true,
            },
        });

        if (!order) {
            return res.status(404).json({ error: 'Pedido não encontrado.' });
        }

        res.status(200).json(order);
    } catch (error) {
        res.status(500).json({ error: 'Não foi possível buscar o pedido.' });
    }
});

// POST /pedidos: Cria um novo pedido para um cliente.
app.post('/pedidos', async (req, res) => {
  const { clientId, items } = req.body;

  if (!clientId || !items || items.length === 0) {
    return res.status(400).json({ error: 'O pedido precisa ter um cliente e pelo menos um item.' });
  }

  try {
    const createdOrder = await prisma.$transaction(async (tx) => {
      // Verifica se o cliente existe
      const client = await tx.client.findUnique({ where: { id: clientId } });
      if (!client) {
        throw new Error(`Cliente com ID ${clientId} não encontrado.`);
      }

      const productIds = items.map(item => item.productId);
      const productsInOrder = await tx.product.findMany({
        where: { id: { in: productIds } },
      });

      const productMap = new Map(productsInOrder.map(p => [p.id, p]));
      let totalOrderValue = 0;

      for (const item of items) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new Error(`Produto com ID ${item.productId} não encontrado.`);
        }
        if (product.stock < item.quantity) {
          throw new Error(`Estoque insuficiente para "${product.name}". Disponível: ${product.stock}, Solicitado: ${item.quantity}.`);
        }
        totalOrderValue += Number(product.price) * item.quantity;
      }
      
      const order = await tx.order.create({
        data: {
          total: totalOrderValue,
          clientId: clientId,
          status: OrderStatus.AGUARDANDO_PAGAMENTO,
        },
      });
      
      for (const item of items) {
        const product = productMap.get(item.productId);
        await tx.orderProducts.create({
          data: {
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            value: product.price,
          },
        });
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }
      
      return tx.order.findUnique({
        where: { id: order.id },
        include: {
          client: true,
          orderProducts: { include: { product: true } }
        }
      });
    });

    res.status(201).json(createdOrder);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// POST /pedidos/:id/pagamento: Processa o pagamento de um pedido.
app.post('/pedidos/:id/pagamento', async (req, res) => {
  const { id } = req.params;
  const { payments } = req.body; // Ex: [{ paymentMethod: "PIX", value: 150.50 }]

  if (!payments || !Array.isArray(payments) || payments.length === 0) {
    return res.status(400).json({ error: 'É necessário fornecer os meios de pagamento.' });
  }

  try {
    const order = await prisma.order.findUnique({ where: { id: parseInt(id) } });

    if (!order) {
      return res.status(404).json({ error: 'Pedido não encontrado.' });
    }

    if (order.status !== 'AGUARDANDO_PAGAMENTO') {
        return res.status(409).json({ error: `Este pedido não pode ser pago pois seu status é "${order.status}".` });
    }

    const totalPaid = payments.reduce((acc, p) => acc + p.value, 0);
    if (totalPaid < order.total) {
        return res.status(400).json({ error: `O valor pago (${totalPaid}) é menor que o total do pedido (${order.total}).` });
    }

    let paymentFailed = false;

    await prisma.$transaction(async (tx) => {
        for (const payment of payments) {
            const success = Math.random() > 0.2; // 80% de chance de sucesso
            
            await tx.payment.create({
                data: {
                    orderId: order.id,
                    paymentMethod: payment.paymentMethod,
                    value: payment.value,
                    success: success,
                }
            });

            if (!success) {
                paymentFailed = true;
            }
        }

        const finalStatus = paymentFailed ? OrderStatus.FALHA_NO_PAGAMENTO : OrderStatus.PAGO;

        // Se o pagamento falhou, também cancela o pedido.
        if (paymentFailed) {
            await tx.order.update({
                where: { id: order.id },
                data: { status: OrderStatus.CANCELADO }
            });

            // Reverte o estoque dos produtos
            const orderProducts = await tx.orderProducts.findMany({ where: { orderId: order.id } });
            for (const item of orderProducts) {
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stock: { increment: item.quantity } }
                });
            }

        } else {
             await tx.order.update({
                where: { id: order.id },
                data: { status: finalStatus }
            });
        }
    });
    
    const updatedOrder = await prisma.order.findUnique({
        where: { id: parseInt(id) },
        include: { payments: true }
    });

    if (paymentFailed) {
        return res.status(400).json({ message: "Um método de pagamento falhou. O pedido foi cancelado e o estoque revertido.", order: updatedOrder });
    }

    res.status(200).json({ message: "Pagamento processado com sucesso!", order: updatedOrder });

  } catch (error) {
    res.status(500).json({ error: 'Ocorreu um erro ao processar o pagamento.' });
  }
});

// GET /pedidos/:id/pagamento: Busca os métodos de pagamento de um pedido.
app.get('/pedidos/:id/pagamento', async (req, res) => {
    const { id } = req.params;
    try {
        const payments = await prisma.payment.findMany({
            where: {
                orderId: parseInt(id, 10),
            },
        });

        if (payments.length === 0) {
            const order = await prisma.order.findUnique({ where: { id: parseInt(id, 10) } });
            if (!order) {
                return res.status(404).json({ error: 'Pedido não encontrado.' });
            }
        }

        res.status(200).json(payments);
    } catch (error) {
        res.status(500).json({ error: 'Não foi possível buscar os pagamentos do pedido.' });
    }
});

const PORT_SERVER = process.env.PORT_SERVER || 3000;
app.listen(PORT_SERVER, () => {
  console.log(`Servidor rodando na porta ${PORT_SERVER}`);
});

