import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { REST, Routes } from 'https://esm.sh/discord.js@14';

// Configurações do Supabase
const supabaseUrl = 'https://zdkyaunhdrjgngyjdnbe.supabase.co';
const supabaseKey = Deno.env.get('ANON_KEY'); // eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpka3lhdW5oZHJqZ25neWpkbmJlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU5OTI3MjIsImV4cCI6MjA3MTU2ODcyMn0.GAgkYR2KGQHYiMR4opPA8UOhdEMBKF0A3EwqazCzknE
const supabase = createClient(supabaseUrl, supabaseKey);

// Configurações do Discord
const DISCORD_TOKEN = Deno.env.get('DISCORD_TOKEN'); // Adicione no ambiente
const GUILD_ID = '1408105062911181011'; // ID do seu servidor
const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

// Mapeamento de produtos, cargos e campos de expiração
const PRODUCT_ROLES = {
  '8106a3e0-4cab-11f0-9a17-a9efc13d6192': '1409610833712906422', // FastCod
  'd882ac50-f07f-11ef-a596-094498781022': '1408105062944870404', // Pressel Lab
  'e93c0470-7a12-11f0-9797-132aec70fda5': '1409610911790010559', // Pressel Hub
};

const PRODUCT_FIELDS = {
  '8106a3e0-4cab-11f0-9a17-a9efc13d6192': {
    has_access: 'has_access_fastcod',
    subscription_end: 'subscription_end_fastcod',
  },
  'd882ac50-f07f-11ef-a596-094498781022': {
    has_access: 'has_access_pressel_lab',
    subscription_end: 'subscription_end_pressel_lab',
  },
  'e93c0470-7a12-11f0-9797-132aec70fda5': {
    has_access: 'has_access_pressel_hub',
    subscription_end: 'subscription_end_pressel_hub',
  },
};

async function syncDiscordRoles() {
  try {
    const currentDate = new Date();
    // Buscar todos os alunos com acesso revogado ou assinatura expirada
    const { data: students, error } = await supabase
      .from('alunos')
      .select('email, discord_id, has_access_fastcod, has_access_pressel_lab, has_access_pressel_hub, subscription_end_fastcod, subscription_end_pressel_lab, subscription_end_pressel_hub');

    if (error) throw error;

    for (const student of students) {
      const discordId = student.discord_id;
      if (!discordId) continue;

      // Verificar cada produto
      for (const [productId, fields] of Object.entries(PRODUCT_FIELDS)) {
        const hasAccessField = fields.has_access;
        const subscriptionEndField = fields.subscription_end;
        const roleId = PRODUCT_ROLES[productId];

        // Verificar se o acesso foi revogado ou a assinatura expirou
        const hasAccess = student[hasAccessField];
        const subscriptionEnd = student[subscriptionEndField] ? new Date(student[subscriptionEndField]) : null;
        const isExpired = subscriptionEnd && subscriptionEnd < currentDate && hasAccess;

        if (!hasAccess || isExpired) {
          if (roleId) {
            // Remover o cargo do Discord
            await rest.put(Routes.guildMemberRole(GUILD_ID, discordId, roleId), { method: 'DELETE' });
            console.log(`Removed role ${roleId} from ${discordId} due to ${!hasAccess ? 'access revoked' : 'subscription expired'}`);
          }
        }
      }
    }
  } catch (err) {
    console.error('Error syncing Discord roles:', err.message);
  }
}

// Executar a sincronização a cada 5 minutos
setInterval(syncDiscordRoles, 5 * 60 * 1000);
syncDiscordRoles(); // Executar imediatamente na inicialização
