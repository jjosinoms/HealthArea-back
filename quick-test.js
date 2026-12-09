const axios = require('axios');

async function quickTest() {
    try {
        // Login admin
        const adminLogin = await axios.post('http://localhost:5000/api/auth/login', {
            email: "jjosinoms@gmail.com",
            password: process.env.SEED_USER_PASSWORD || "troque-esta-senha"
        });
        
        const adminToken = adminLogin.data.token;
        console.log('✅ Token obtido');
        
        // Buscar Usuária
        const usersResponse = await axios.get('http://localhost:5000/api/users?limit=100', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        
        const valeria = usersResponse.data.data.users.find(u => u.email === 'teste@exemplo.com');
        console.log('✅ Usuário encontrado:', valeria._id);
        
        // Testar login antes
        console.log('\n🔐 Testando login ANTES da atualização...');
        try {
            await axios.post('http://localhost:5000/api/auth/login', {
                email: "teste@exemplo.com",
                password: process.env.SEED_USER_PASSWORD || "troque-esta-senha"
            });
            console.log('✅ Login funcionou ANTES');
        } catch (e) {
            console.log('❌ Login falhou ANTES');
        }
        
        // Update SEM senha (apenas nome)
        console.log('\n📝 Atualizando apenas o nome...');
        await axios.put(`http://localhost:5000/api/users/${valeria._id}`, {
            name: "Usuária Teste Rápido",
            email: "teste@exemplo.com",
            role: "psychologist"
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            }
        });
        
        console.log('✅ Atualização concluída');
        
        // Testar login depois  
        console.log('\n🔐 Testando login DEPOIS da atualização...');
        try {
            await axios.post('http://localhost:5000/api/auth/login', {
                email: "teste@exemplo.com",
                password: process.env.SEED_USER_PASSWORD || "troque-esta-senha"
            });
            console.log('✅ LOGIN FUNCIONOU! Problema resolvido! 🎉');
        } catch (e) {
            console.log('❌ Login ainda falha - problema persiste');
        }

    } catch (error) {
        console.log('❌ Erro:', error.message);
    }
}

console.log('=== TESTE RÁPIDO ===');
quickTest();