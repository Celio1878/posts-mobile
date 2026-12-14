export type MobileManualChannelId = 'linkedin' | 'twitter' | 'meta' | 'substack' | 'image-host';

export interface MobileManualCopyable {
  label: string;
  value: string;
}

export interface MobileManualStep {
  title: string;
  detail: string;
}

export interface MobileManualChannelGuide {
  id: MobileManualChannelId;
  configTarget: 'linkedin' | 'twitter' | 'meta' | 'substack' | null;
  name: string;
  tagline: string;
  brandColor: string;
  portalUrl: string;
  portalLabel: string;
  authModes: string[];
  copyables: MobileManualCopyable[];
  inlineSteps: string[];
  steps: MobileManualStep[];
  notes?: string;
}

export interface MobileLifecycleEntry {
  platform: string;
  method: string;
  lifespan: string;
  renewal: string;
}

export interface MobileTroubleshootingEntry {
  code: string;
  platform: string;
  symptom: string;
  fix: string;
}

export interface MobileCredentialsManualContent {
  channels: MobileManualChannelGuide[];
  securitySummary: string;
  tokenLifecycle: MobileLifecycleEntry[];
  troubleshooting: MobileTroubleshootingEntry[];
}

const MOBILE_MANUAL_EN: MobileCredentialsManualContent = {
  channels: [
    {
      id: 'linkedin',
      configTarget: 'linkedin',
      name: 'LinkedIn',
      tagline: 'BYO OAuth 2.0 PKCE or 1-Step Access Token Auto-Detect for personal profiles.',
      brandColor: '#0077B5',
      portalUrl: 'https://www.linkedin.com/developers/apps',
      portalLabel: 'LinkedIn Developer Portal',
      authModes: ['BYO OAuth 2.0', 'Token Auto-Detect', 'Manual URN + Token'],
      copyables: [
        {
          label: 'Mobile HTTPS Redirect URI (bridges to posthub://)',
          value: 'https://aldeon.app/postshub/oauth/callback',
        },
        {
          label: 'Required OAuth 2.0 Scopes',
          value: 'openid profile w_member_social email',
        },
      ],
      inlineSteps: [
        'Create an App at linkedin.com/developers/apps and associate a LinkedIn Page.',
        'In Products, add "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect".',
        'In Auth -> Authorized redirect URLs, add https://aldeon.app/postshub/oauth/callback.',
        'Paste Client ID + Client Secret below to launch OAuth, or generate a token in OAuth 2.0 Tools and paste into Auto-Detect.',
      ],
      steps: [
        {
          title: 'Create a LinkedIn Developer App',
          detail:
            'Open linkedin.com/developers/apps, tap Create app, enter an app name, and link any LinkedIn Page you manage.',
        },
        {
          title: 'Enable Required Products',
          detail:
            'Open Products and request "Share on LinkedIn" (w_member_social) and "Sign In with LinkedIn using OpenID Connect" (openid, profile, email).',
        },
        {
          title: 'Add HTTPS Redirect URI',
          detail:
            'LinkedIn requires an HTTPS callback URL. In Auth -> Authorized redirect URLs, add https://aldeon.app/postshub/oauth/callback (PostHub bounces your auth code straight back into the mobile app with zero cloud storage).',
        },
        {
          title: 'Connect via BYO OAuth or Access Token',
          detail:
            'Enter Client ID + Client Secret in Advanced -> Custom Developer App Keys and tap Launch Custom OAuth, or generate an Access Token in LinkedIn OAuth 2.0 Tools and paste into Auto-Detect.',
        },
      ],
      notes: 'PostHub stores your tokens strictly in hardware-backed Expo SecureStore on this device.',
    },
    {
      id: 'twitter',
      configTarget: 'twitter',
      name: 'X (Twitter)',
      tagline: 'OAuth 2.0 PKCE (with auto-refresh) or OAuth 1.0a 4-key credentials.',
      brandColor: '#94A3B8',
      portalUrl: 'https://developer.x.com/en/portal/dashboard',
      portalLabel: 'X Developer Portal',
      authModes: ['OAuth 2.0 PKCE', 'OAuth 1.0a 4-Key'],
      copyables: [
        {
          label: 'Mobile HTTPS Redirect URI (Recommended)',
          value: 'https://aldeon.app/postshub/oauth/callback',
        },
        {
          label: 'Native Deep-Link URI (Optional)',
          value: 'posthub://oauth-callback',
        },
        {
          label: 'Required OAuth 2.0 Scopes',
          value: 'tweet.read tweet.write users.read media.write offline.access',
        },
      ],
      inlineSteps: [
        'Open developer.x.com/en/portal/dashboard, create a Project + App, and open User authentication settings.',
        'Set App permissions to "Read and write" and Type of App to "Native App".',
        'Add Redirect URI: https://aldeon.app/postshub/oauth/callback (and optionally posthub://oauth-callback).',
        'Enter OAuth 2.0 Client ID/Secret in Custom Developer App Keys OR paste all 4 OAuth 1.0a keys below.',
      ],
      steps: [
        {
          title: 'Create Project & App in X Portal',
          detail:
            'Sign in to developer.x.com/en/portal/dashboard (Free tier works for posting) and create a Project + App.',
        },
        {
          title: 'Set Read & Write + Callback URI',
          detail:
            'Under User authentication settings, select "Read and write", choose Native App, and whitelist https://aldeon.app/postshub/oauth/callback.',
        },
        {
          title: 'Option A: OAuth 2.0 PKCE (Recommended)',
          detail:
            'Enter your Client ID (and Client Secret if confidential) in Advanced -> Custom Developer App Keys and tap Launch Custom OAuth. Enables offline.access auto-refresh and media.write.',
        },
        {
          title: 'Option B: OAuth 1.0a 4-Key Fallback',
          detail:
            'Generate Consumer Key/Secret and Access Token/Secret AFTER setting Read and write permissions, then paste all 4 fields in Advanced.',
        },
      ],
      notes: 'Changing permissions to Read+Write requires regenerating OAuth 1.0a Access Tokens.',
    },
    {
      id: 'meta',
      configTarget: 'meta',
      name: 'Meta (Facebook & Instagram)',
      tagline: 'Connect a Facebook Page and linked Instagram Business account together.',
      brandColor: '#1877F2',
      portalUrl: 'https://developers.facebook.com/apps/',
      portalLabel: 'Meta Developer Portal',
      authModes: ['BYO Meta OAuth', 'Graph Token Auto-Detect', 'Manual Page/IG IDs'],
      copyables: [
        {
          label: 'Mobile HTTPS Redirect URI',
          value: 'https://aldeon.app/postshub/oauth/callback',
        },
        {
          label: 'Required Meta Graph Scopes',
          value: 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management',
        },
      ],
      inlineSteps: [
        'Ensure your Instagram account is Professional (Business/Creator) and linked to your Facebook Page.',
        'At developers.facebook.com/apps/, create a Business App, add Facebook Login for Business, and whitelist https://aldeon.app/postshub/oauth/callback.',
        'Enter App ID + App Secret in Advanced and tap Launch Custom OAuth, OR paste a Graph API Explorer token in Auto-Detect.',
        'Select your target Facebook Page when prompted (linked Instagram Business is detected automatically).',
      ],
      steps: [
        {
          title: 'Link Instagram Professional to Facebook Page',
          detail:
            'Instagram Graph API only posts to Business/Creator accounts linked to a Facebook Page you manage.',
        },
        {
          title: 'Create Meta Business App & Add Redirect URI',
          detail:
            'At developers.facebook.com/apps/, create a Business App, add Facebook Login for Business, and add https://aldeon.app/postshub/oauth/callback under Valid OAuth Redirect URIs.',
        },
        {
          title: 'Connect via BYO OAuth or Graph API Explorer',
          detail:
            'Providing App ID + App Secret upgrades tokens to 60-day User tokens and permanent Page Access Tokens. Alternatively, generate a token in Graph API Explorer with all 6 scopes and paste into Auto-Detect.',
        },
        {
          title: 'Instagram Image Hosting',
          detail:
            'Instagram Graph API requires a public HTTPS image URL. Paste a public URL in Compose, configure free Cloudinary/ImgBB in Settings, or use the Share button.',
        },
      ],
    },
    {
      id: 'substack',
      configTarget: 'substack',
      name: 'Substack',
      tagline: 'Session cookie auto-discovery + 6-digit email verification for straight publishing.',
      brandColor: '#FF6719',
      portalUrl: 'https://substack.com/dashboard',
      portalLabel: 'Substack Dashboard',
      authModes: ['Session Cookie Auto-Detect', 'Copy-as-cURL', '6-Digit Email Step-Up'],
      copyables: [
        {
          label: 'Cookie Name (Browser DevTools)',
          value: 'substack.sid',
        },
        {
          label: 'Publication URL Format',
          value: 'https://<your-publication>.substack.com',
        },
      ],
      inlineSteps: [
        'Log into substack.com in a desktop browser and open DevTools (F12).',
        'Open Application -> Cookies -> https://substack.com and copy "substack.sid" (or Network -> Copy as cURL).',
        'Paste into Step 1 above and tap Auto-Detect & Connect.',
        'Run Step 2 (6-digit email code) to unlock straight publishing, or toggle "Email subscribers on publish" OFF for web-only.',
      ],
      steps: [
        {
          title: 'Sign Into Substack on Desktop Browser',
          detail:
            'Open substack.com on Chrome, Edge, Brave, or Firefox, log in, and press F12 to open Developer Tools.',
        },
        {
          title: 'Extract substack.sid or Copy-as-cURL',
          detail:
            'In Application -> Cookies -> https://substack.com, copy the value of "substack.sid" (starts with s%3A...). Alternatively, right-click any API request in Network -> Copy as cURL.',
        },
        {
          title: 'Auto-Detect Publication',
          detail:
            'Paste the cookie into Step 1 in PostHub Substack settings and tap Auto-Detect & Connect to resolve your publication subdomain.',
        },
        {
          title: 'Unlock Straight Publishing (Step 2)',
          detail:
            'Tap "Send 6-Digit Verification Code" and enter the email code to authorize straight publishing. Toggle "Email subscribers on publish" OFF for web-only posts.',
        },
      ],
    },
    {
      id: 'image-host',
      configTarget: null,
      name: 'Instagram Image Host (Cloudinary / ImgBB)',
      tagline: 'Optional free public HTTPS image hosting for direct Instagram Graph API publishing.',
      brandColor: '#F59E0B',
      portalUrl: 'https://cloudinary.com/console',
      portalLabel: 'Cloudinary Console',
      authModes: ['Cloudinary Unsigned Preset', 'ImgBB API Key', 'Public HTTPS URL / Share'],
      copyables: [
        {
          label: 'ImgBB API Key Portal',
          value: 'https://api.imgbb.com/',
        },
      ],
      inlineSteps: [
        'Only required if publishing local Cover Studio / camera photos directly via Instagram Graph API.',
        'Cloudinary (Free): Console -> Settings -> Upload -> Upload presets -> Add preset -> Signing Mode: Unsigned.',
        'ImgBB (Free): Visit api.imgbb.com -> Get API Key -> paste in Settings -> Instagram Image Host.',
      ],
      steps: [
        {
          title: 'Optional Setup',
          detail:
            'LinkedIn, X, and Facebook accept direct local image uploads. Only Instagram Graph API requires a public HTTPS URL.',
        },
        {
          title: 'Cloudinary Free Unsigned Preset',
          detail:
            'Sign up at cloudinary.com, copy your Cloud Name from Console, create an Unsigned Upload Preset in Settings -> Upload, and save both in PostHub Settings -> Instagram Image Host.',
        },
        {
          title: 'ImgBB Free API Key',
          detail:
            'Sign up at imgbb.com, copy your API Key from api.imgbb.com, select ImgBB in PostHub Settings, and save.',
        },
      ],
    },
  ],
  securitySummary:
    'All credentials stay strictly on this device inside hardware-backed Expo SecureStore (iOS Keychain / Android Keystore). Zero cloud servers or Vercel relays ever see your tokens.',
  tokenLifecycle: [
    {
      platform: 'LinkedIn',
      method: 'OAuth 2.0 / Access Token',
      lifespan: '~60 days',
      renewal: 'Auto-refreshes when BYO Client ID + Secret are saved; otherwise re-auth.',
    },
    {
      platform: 'X (Twitter)',
      method: 'OAuth 2.0 PKCE',
      lifespan: '2h access + rotating refresh',
      renewal: 'Automatic on 401 when offline.access + Client ID are stored.',
    },
    {
      platform: 'X (Twitter)',
      method: 'OAuth 1.0a 4-Key',
      lifespan: 'Long-lived until revoked',
      renewal: 'Only breaks if regenerated or permissions changed in X Portal.',
    },
    {
      platform: 'Meta (FB & IG)',
      method: 'BYO OAuth / Token Upgrade',
      lifespan: '1h -> 60d -> Permanent Page Token',
      renewal: 'App ID + Secret upgrade User tokens to non-expiring Page Access Tokens.',
    },
    {
      platform: 'Substack',
      method: 'Session Cookie (substack.sid)',
      lifespan: '~25-30 days',
      renewal: 'PostHub alerts after 25 days; paste a fresh cookie from browser DevTools.',
    },
  ],
  troubleshooting: [
    {
      code: 'LinkedIn 401 / 403 / 426',
      platform: 'LinkedIn',
      symptom: 'Publish fails with 401 Unauthorized or 403/426.',
      fix: 'Ensure both "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect" are added, and refresh expired 60-day tokens.',
    },
    {
      code: 'X 403 / 415 Callback',
      platform: 'X (Twitter)',
      symptom: 'Forbidden on post or Callback URL rejected.',
      fix: 'Set App permissions to "Read and write" BEFORE generating OAuth 1.0a tokens and whitelist https://aldeon.app/postshub/oauth/callback.',
    },
    {
      code: 'Instagram 9007 / (#200)',
      platform: 'Instagram',
      symptom: 'Media container failed or missing HTTPS image URL.',
      fix: 'Verify IG is Business/Creator linked to your Facebook Page, all 6 Meta scopes are granted, and an HTTPS image URL or Cloudinary/ImgBB is set.',
    },
    {
      code: 'Substack 400 / Step-Up / ASCII',
      platform: 'Substack',
      symptom: 'Reauth fails or draft requires verification.',
      fix: 'Never paste masked dots ("●●●●●●●●"). Paste a fresh substack.sid, complete Step 2 6-digit code, or disable "Email subscribers on publish".',
    },
  ],
};

const MOBILE_MANUAL_PT: MobileCredentialsManualContent = {
  channels: [
    {
      id: 'linkedin',
      configTarget: 'linkedin',
      name: 'LinkedIn',
      tagline: 'OAuth 2.0 PKCE próprio ou Autodetecção em 1 passo com Access Token.',
      brandColor: '#0077B5',
      portalUrl: 'https://www.linkedin.com/developers/apps',
      portalLabel: 'Portal de Desenvolvedores LinkedIn',
      authModes: ['OAuth 2.0 Próprio', 'Autodetecção de Token', 'URN + Token Manual'],
      copyables: [
        {
          label: 'Redirect URI HTTPS Mobile (redireciona para posthub://)',
          value: 'https://aldeon.app/postshub/oauth/callback',
        },
        {
          label: 'Escopos OAuth 2.0 Obrigatórios',
          value: 'openid profile w_member_social email',
        },
      ],
      inlineSteps: [
        'Crie um App em linkedin.com/developers/apps e vincule uma Página do LinkedIn.',
        'Em Products, adicione "Share on LinkedIn" e "Sign In with LinkedIn using OpenID Connect".',
        'Em Auth -> Authorized redirect URLs, adicione https://aldeon.app/postshub/oauth/callback.',
        'Informe Client ID + Client Secret abaixo para iniciar o OAuth, ou gere um token em OAuth 2.0 Tools e cole em Autodetectar.',
      ],
      steps: [
        {
          title: 'Criar App no LinkedIn Developer Portal',
          detail:
            'Acesse linkedin.com/developers/apps, toque em Create app, defina um nome e associe uma Página do LinkedIn que você administra.',
        },
        {
          title: 'Ativar Produtos Obrigatórios',
          detail:
            'Em Products, solicite "Share on LinkedIn" (w_member_social) e "Sign In with LinkedIn using OpenID Connect" (openid, profile, email).',
        },
        {
          title: 'Cadastrar Redirect URI HTTPS',
          detail:
            'O LinkedIn exige URL HTTPS. Em Auth -> Authorized redirect URLs, adicione https://aldeon.app/postshub/oauth/callback (o PostHub retorna o código ao app mobile sem armazenar nada na nuvem).',
        },
        {
          title: 'Conectar via OAuth Próprio ou Access Token',
          detail:
            'Preencha Client ID + Client Secret em Avançado -> Chaves de App Próprio e toque em Iniciar OAuth, ou gere um token em OAuth 2.0 Tools e cole em Autodetectar.',
        },
      ],
      notes: 'O PostHub guarda seus tokens exclusivamente no Expo SecureStore protegido por hardware neste aparelho.',
    },
    {
      id: 'twitter',
      configTarget: 'twitter',
      name: 'X (Twitter)',
      tagline: 'OAuth 2.0 PKCE (com renovação automática) ou OAuth 1.0a de 4 chaves.',
      brandColor: '#94A3B8',
      portalUrl: 'https://developer.x.com/en/portal/dashboard',
      portalLabel: 'Portal de Desenvolvedores X',
      authModes: ['OAuth 2.0 PKCE', 'OAuth 1.0a 4 Chaves'],
      copyables: [
        {
          label: 'Redirect URI HTTPS Mobile (Recomendada)',
          value: 'https://aldeon.app/postshub/oauth/callback',
        },
        {
          label: 'Deep-Link Nativo (Opcional)',
          value: 'posthub://oauth-callback',
        },
        {
          label: 'Escopos OAuth 2.0 Obrigatórios',
          value: 'tweet.read tweet.write users.read media.write offline.access',
        },
      ],
      inlineSteps: [
        'Acesse developer.x.com/en/portal/dashboard, crie um Project + App e abra User authentication settings.',
        'Defina permissões como "Read and write" e Type of App como "Native App".',
        'Cadastre a Redirect URI: https://aldeon.app/postshub/oauth/callback (e opcionalmente posthub://oauth-callback).',
        'Informe Client ID/Secret OAuth 2.0 em Chaves de App Próprio OU cole as 4 chaves OAuth 1.0a abaixo.',
      ],
      steps: [
        {
          title: 'Criar Project e App no Portal do X',
          detail:
            'Entre em developer.x.com/en/portal/dashboard (o plano Free permite publicar) e crie um Project + App.',
        },
        {
          title: 'Configurar Read & Write + Callback URI',
          detail:
            'Em User authentication settings, selecione "Read and write", escolha Native App e cadastre https://aldeon.app/postshub/oauth/callback.',
        },
        {
          title: 'Opção A: OAuth 2.0 PKCE (Recomendado)',
          detail:
            'Informe Client ID (e Client Secret se aplicável) em Avançado -> Chaves de App Próprio e toque em Iniciar OAuth. Ativa refresh automático via offline.access e envio de mídia.',
        },
        {
          title: 'Opção B: Fallback OAuth 1.0a (4 Chaves)',
          detail:
            'Gere Consumer Key/Secret e Access Token/Secret APÓS ativar "Read and write" e preencha os 4 campos em Avançado.',
        },
      ],
      notes: 'Ao mudar permissões para Read+Write, é necessário gerar novamente os Access Tokens OAuth 1.0a.',
    },
    {
      id: 'meta',
      configTarget: 'meta',
      name: 'Meta (Facebook e Instagram)',
      tagline: 'Conecte sua Página do Facebook e conta Instagram Business vinculada juntas.',
      brandColor: '#1877F2',
      portalUrl: 'https://developers.facebook.com/apps/',
      portalLabel: 'Meta Developer Portal',
      authModes: ['OAuth Meta Próprio', 'Autodetecção Graph Token', 'IDs e Tokens Manuais'],
      copyables: [
        {
          label: 'Redirect URI HTTPS Mobile',
          value: 'https://aldeon.app/postshub/oauth/callback',
        },
        {
          label: 'Escopos Meta Graph Obrigatórios',
          value: 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management',
        },
      ],
      inlineSteps: [
        'Confirme que seu Instagram é Profissional (Business/Creator) e está vinculado à sua Página do Facebook.',
        'Em developers.facebook.com/apps/, crie um App Business, adicione Facebook Login for Business e cadastre https://aldeon.app/postshub/oauth/callback.',
        'Informe App ID + App Secret em Avançado e inicie o OAuth, OU cole um token do Graph API Explorer em Autodetectar.',
        'Escolha a Página do Facebook desejada quando solicitado (o Instagram vinculado é detectado automaticamente).',
      ],
      steps: [
        {
          title: 'Vincular Instagram Profissional à Página do Facebook',
          detail:
            'A Instagram Graph API só publica em contas Business/Creator vinculadas a uma Página do Facebook administrada por você.',
        },
        {
          title: 'Criar App Business e Cadastrar Redirect URI',
          detail:
            'Em developers.facebook.com/apps/, crie um App Business, adicione Facebook Login for Business e cadastre https://aldeon.app/postshub/oauth/callback em Valid OAuth Redirect URIs.',
        },
        {
          title: 'Conectar via OAuth Próprio ou Graph API Explorer',
          detail:
            'Informar App ID + App Secret converte tokens curtos em User Token de 60 dias e Page Token permanente. Você também pode gerar um token no Graph API Explorer com os 6 escopos e colar em Autodetectar.',
        },
        {
          title: 'Hospedagem de Imagens do Instagram',
          detail:
            'A Instagram Graph API exige URL HTTPS pública de imagem. Cole uma URL HTTPS em Criar, configure Cloudinary/ImgBB em Configurações ou use o botão Compartilhar.',
        },
      ],
    },
    {
      id: 'substack',
      configTarget: 'substack',
      name: 'Substack',
      tagline: 'Autodescoberta via cookie de sessão + verificação de 6 dígitos para publicar direto.',
      brandColor: '#FF6719',
      portalUrl: 'https://substack.com/dashboard',
      portalLabel: 'Painel do Substack',
      authModes: ['Autodetecção por Cookie', 'Copy-as-cURL', 'Código de 6 Dígitos'],
      copyables: [
        {
          label: 'Nome do Cookie (DevTools do Navegador)',
          value: 'substack.sid',
        },
        {
          label: 'Formato da URL da Publicação',
          value: 'https://<sua-publicacao>.substack.com',
        },
      ],
      inlineSteps: [
        'Entre em substack.com em um navegador desktop e abra o DevTools (F12).',
        'Abra Application -> Cookies -> https://substack.com e copie "substack.sid" (ou Network -> Copy as cURL).',
        'Cole no Passo 1 acima e toque em Autodetectar e Conectar.',
        'Execute o Passo 2 (código de 6 dígitos) para liberar publicação direta, ou desative "Enviar e-mail aos assinantes" para publicar apenas na web.',
      ],
      steps: [
        {
          title: 'Entrar no Substack pelo Navegador Desktop',
          detail:
            'Abra substack.com no Chrome, Edge, Brave ou Firefox, faça login e pressione F12 para abrir o DevTools.',
        },
        {
          title: 'Extrair substack.sid ou Copy-as-cURL',
          detail:
            'Em Application -> Cookies -> https://substack.com, copie o valor de "substack.sid" (começa com s%3A...). Você também pode clicar com o botão direito em uma requisição na aba Network -> Copy as cURL.',
        },
        {
          title: 'Autodetectar Publicação',
          detail:
            'Cole o cookie no Passo 1 nas configurações de Substack do PostHub e toque em Autodetectar e Conectar para detectar o subdomínio.',
        },
        {
          title: 'Liberar Publicação Direta (Passo 2)',
          detail:
            'Toque em "Enviar Código de 6 Dígitos" e informe o código enviado por e-mail. Desative "Enviar e-mail aos assinantes" para publicar apenas na web.',
        },
      ],
    },
    {
      id: 'image-host',
      configTarget: null,
      name: 'Hospedagem de Imagens Instagram (Cloudinary / ImgBB)',
      tagline: 'Hospedagem HTTPS gratuita opcional para publicar capas locais direto no Instagram.',
      brandColor: '#F59E0B',
      portalUrl: 'https://cloudinary.com/console',
      portalLabel: 'Console Cloudinary',
      authModes: ['Cloudinary Unsigned Preset', 'Chave ImgBB', 'URL HTTPS Pública / Compartilhar'],
      copyables: [
        {
          label: 'Portal de Chave ImgBB',
          value: 'https://api.imgbb.com/',
        },
      ],
      inlineSteps: [
        'Opcional: necessário apenas para publicar fotos locais / capas direto via Instagram Graph API.',
        'Cloudinary (Grátis): Console -> Settings -> Upload -> Upload presets -> Add preset -> Signing Mode: Unsigned.',
        'ImgBB (Grátis): Acesse api.imgbb.com -> Get API Key -> cole em Configurações -> Hospedagem de Imagem.',
      ],
      steps: [
        {
          title: 'Configuração Opcional',
          detail:
            'LinkedIn, X e Facebook aceitam upload direto de imagens locais. Apenas a Instagram Graph API exige URL HTTPS pública.',
        },
        {
          title: 'Preset Unsigned Gratuito no Cloudinary',
          detail:
            'Crie conta em cloudinary.com, copie o Cloud Name no Console, crie um Upload Preset Unsigned em Settings -> Upload e salve ambos em Configurações -> Hospedagem de Imagem.',
        },
        {
          title: 'Chave Gratuita no ImgBB',
          detail:
            'Crie conta em imgbb.com, copie sua API Key em api.imgbb.com, selecione ImgBB em Configurações e salve.',
        },
      ],
    },
  ],
  securitySummary:
    'Todas as credenciais ficam estritamente neste dispositivo dentro do Expo SecureStore protegido por hardware (iOS Keychain / Android Keystore). Nenhum servidor ou relay na nuvem acessa seus tokens.',
  tokenLifecycle: [
    {
      platform: 'LinkedIn',
      method: 'OAuth 2.0 / Access Token',
      lifespan: '~60 dias',
      renewal: 'Renova automaticamente se Client ID + Secret próprios estiverem salvos; caso contrário, reconecte.',
    },
    {
      platform: 'X (Twitter)',
      method: 'OAuth 2.0 PKCE',
      lifespan: '2h access + refresh rotativo',
      renewal: 'Automático em erro 401 quando offline.access + Client ID estão salvos.',
    },
    {
      platform: 'X (Twitter)',
      method: 'OAuth 1.0a 4 Chaves',
      lifespan: 'Longa duração até revogação',
      renewal: 'Só expira se regenerado ou se permissões mudarem no Portal do X.',
    },
    {
      platform: 'Meta (FB e IG)',
      method: 'OAuth Próprio / Upgrade',
      lifespan: '1h -> 60d -> Page Token Permanente',
      renewal: 'App ID + Secret convertem User Tokens em Page Tokens que não expiram.',
    },
    {
      platform: 'Substack',
      method: 'Cookie de Sessão (substack.sid)',
      lifespan: '~25-30 dias',
      renewal: 'O PostHub avisa após 25 dias; cole um cookie novo do DevTools do navegador.',
    },
  ],
  troubleshooting: [
    {
      code: 'LinkedIn 401 / 403 / 426',
      platform: 'LinkedIn',
      symptom: 'Falha ao publicar com 401 Unauthorized ou 403/426.',
      fix: 'Confirme "Share on LinkedIn" e "Sign In with LinkedIn using OpenID Connect" ativos e renove tokens expirados de 60 dias.',
    },
    {
      code: 'X 403 / 415 Callback',
      platform: 'X (Twitter)',
      symptom: 'Proibido ao publicar ou Callback URL rejeitada.',
      fix: 'Defina permissões "Read and write" ANTES de gerar tokens OAuth 1.0a e cadastre https://aldeon.app/postshub/oauth/callback.',
    },
    {
      code: 'Instagram 9007 / (#200)',
      platform: 'Instagram',
      symptom: 'Contêiner de mídia falhou ou URL HTTPS ausente.',
      fix: 'Confirme IG Business/Creator vinculado à Página do Facebook, os 6 escopos Meta concedidos e URL HTTPS ou Cloudinary/ImgBB configurado.',
    },
    {
      code: 'Substack 400 / Step-Up / ASCII',
      platform: 'Substack',
      symptom: 'Reautenticação falha ou rascunho exige verificação.',
      fix: 'Nunca cole pontos mascarados ("●●●●●●●●"). Cole um substack.sid novo, conclua o código de 6 dígitos ou desative "Enviar e-mail aos assinantes".',
    },
  ],
};

export function getMobileCredentialsManual(lang?: string | null): MobileCredentialsManualContent {
  return String(lang || '').toLowerCase().startsWith('pt') ? MOBILE_MANUAL_PT : MOBILE_MANUAL_EN;
}

export function getMobileManualChannel(
  lang: string | null | undefined,
  channelId: MobileManualChannelId
): MobileManualChannelGuide {
  const manual = getMobileCredentialsManual(lang);
  return manual.channels.find((c) => c.id === channelId) ?? manual.channels[0]!;
}
