const axios = require('axios');

async function recreateValeria() {
    try {
        // 1. Login como admin
        console.log('🔑 Fazendo login como admin...');
        const adminLogin = await axios.post('http://localhost:5000/api/auth/login', {
            email: "jjosinoms@gmail.com",
            password: process.env.SEED_USER_PASSWORD || "troque-esta-senha"
        });
        
        const adminToken = adminLogin.data.token;
        console.log('✅ Token admin obtido');
        
        // 2. Deletar o usuário atual (se existir)
        console.log('\n🗑️ Deletando usuário atual da Usuária...');
        
        const userId = '68d46b0550f0b20079714aa9';
        
        try {
            await axios.delete(`http://localhost:5000/api/users/${userId}`, {
                headers: {
                    'Authorization': `Bearer ${adminToken}`
                }
            });
            console.log('✅ Usuário deletado com sucesso!');
        } catch (deleteError) {
            console.log('⚠️ Erro ao deletar (pode já estar deletado):', deleteError.response?.data?.message);
        }

        // 3. Aguardar um momento
        console.log('⏳ Aguardando 2 segundos...');
        await new Promise(resolve => setTimeout(resolve, 2000));

        // 4. Criar novo usuário com dados limpos
        console.log('\n👤 Criando novo usuário para Usuária...');
        
        const newUserData = {
            name: "Usuária de Teste",
            email: "teste@exemplo.com",
            password: process.env.SEED_USER_PASSWORD || "troque-esta-senha",
            role: "psychologist",
            crp: "00/000000",
            specialization: "Psicologia Clínica",
            phone: "21987131109",
            lgpdConsent: {
                dataProcessingConsent: true,
                consentDate: new Date().toISOString(),
                ipAddress: "127.0.0.1"
            }
        };

        console.log('📋 Dados do novo usuário:');
        console.log('- Nome:', newUserData.name);
        console.log('- Email:', newUserData.email);
        console.log('- Senha:', newUserData.password);
        console.log('- Role:', newUserData.role);
        console.log('- CRP:', newUserData.crp);

        const createResponse = await axios.post('http://localhost:5000/api/users', newUserData, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            }
        });

        console.log('✅ NOVO USUÁRIO CRIADO COM SUCESSO!');
        console.log('- ID:', createResponse.data.user._id);
        console.log('- Nome:', createResponse.data.user.name);
        console.log('- Email:', createResponse.data.user.email);
        console.log('- Role:', createResponse.data.user.role);
        console.log('- Ativo:', createResponse.data.user.isActive);

        // 5. Testar login imediatamente
        console.log('\n🔐 Testando login do usuário recém-criado...');
        
        await new Promise(resolve => setTimeout(resolve, 1000)); // Aguardar 1 segundo
        
        const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
            email: "teste@exemplo.com",
            password: process.env.SEED_USER_PASSWORD || "troque-esta-senha"
        });

        console.log('🎉 LOGIN FUNCIONOU PERFEITAMENTE!');
        console.log('✅ PROBLEMA RESOLVIDO!');
        console.log('📋 Dados do login:');
        console.log('- Nome:', loginResponse.data.user?.name);
        console.log('- Email:', loginResponse.data.user?.email);
        console.log('- Role:', loginResponse.data.user?.role);
        console.log('- Token:', loginResponse.data.token ? 'Gerado com sucesso' : 'Falhou');

        console.log('\n💡 RESUMO:');
        console.log('O usuário anterior tinha algum problema interno.');
        console.log('O novo usuário foi criado e pode fazer login imediatamente.');
        console.log('Credenciais: teste@exemplo.com / <senha-de-teste>');

    } catch (error) {
        console.log('❌ Erro na recriação:', error.response?.data?.message || error.message);
        
        if (error.response?.data) {
            console.log('🔍 Detalhes:', JSON.stringify(error.response.data, null, 2));
        }
        
        // Se a criação falhou por usuário já existir, tentar login mesmo assim
        if (error.response?.status === 400 && error.response?.data?.message?.includes('já existe')) {
            console.log('\n💡 Usuário já existe, testando login...');
            try {
                const loginResponse = await axios.post('http://localhost:5000/api/auth/login', {
                    email: "teste@exemplo.com",
                    password: process.env.SEED_USER_PASSWORD || "troque-esta-senha"
                });
                console.log('✅ Login funcionou com usuário existente!');
            } catch (loginError) {
                console.log('❌ Login ainda falha:', loginError.response?.data?.message);
            }
        }
    }
}

console.log('=== RECRIAÇÃO COMPLETA DA VALÉRIA ===');
recreateValeria();