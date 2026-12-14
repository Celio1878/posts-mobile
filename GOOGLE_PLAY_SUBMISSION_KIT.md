# PostsHub (`com.aldeon.posthub`) — Google Play Store Submission Kit

This guide contains all copy, policy answers, Data Safety disclosures, and configuration required to complete the submission of **PostsHub** on the **Google Play Console**.

---

## 1. App Basics & Store Listing Details

### 1.1 App Identity
- **App Name:** `PostsHub` (or `PostsHub - Social Media Engine`)
- **Default Language:** English (United States) - `en-US`
- **Secondary Language:** Portuguese (Brazil) - `pt-BR`
- **App or Game:** App
- **Free or Paid:** Free (Contains In-App Purchases / Subscriptions)

### 1.2 Store Listing Copy (English - `en-US`)
- **Short Description (max 80 chars):**
  > Autonomous social media publishing engine with AI copy & 1-click approvals.
- **Full Description (max 4000 chars):**
  ```text
  PostsHub is the autonomous AI-powered social media management and publishing engine designed for content creators, engineering leaders, and marketing teams.

  Draft, schedule, and analyze posts across all your major social channels simultaneously while leveraging AI to craft high-impact, platform-optimized copy and cover art in seconds.

  KEY FEATURES:

  • Multi-Platform Social Publishing:
  Seamlessly dispatch and schedule posts to LinkedIn, X (Twitter), Substack, Facebook, and Instagram from one unified studio.

  • AI Copywriter:
  Turn any idea, topic, or technical concept into engaging posts formatted specifically for each platform's character limits, hashtag styles, and audience expectations. Choose from 5 distinct tones: Professional, Engaging, Technical, Casual, or Inspiring.

  • 1-Click Queue & Approval Flow:
  Review automated and scheduled drafts with ease. Approve with a single tap, reject, or make instant tweaks with AI prompt refinements.

  • Intelligent Scheduling:
  Schedule posts for optimal times with quick presets (In 1 Hour, Tomorrow Morning, Tomorrow Evening) or automated daily dispatch.

  • Analytics & Performance Tracking:
  Monitor total published posts, queued drafts, success rates, and cross-channel distributions from an intuitive glassmorphism dashboard.

  • Real-Time Cloud Sync:
  Part of the Aldeon ecosystem with seamless real-time synchronization between mobile and web consoles.
  ```

### 1.3 Store Listing Copy (Portuguese - `pt-BR`)
- **Short Description (max 80 chars):**
  > Motor autônomo de publicação social com redação via IA e aprovações.
- **Full Description (max 4000 chars):**
  ```text
  PostsHub é o motor autônomo de publicação e gerenciamento de redes sociais com inteligência artificial, projetado para criadores de conteúdo, líderes de tecnologia e equipes de marketing.

  Crie, agende e acompanhe postagens em todas as suas principais redes simultaneamente, utilizando IA para gerar textos de alto impacto e capas otimizadas para cada plataforma.

  RECURSOS PRINCIPAIS:

  • Publicação Multi-Plataforma:
  Dispare e agende posts com facilidade no LinkedIn, X (Twitter), Substack, Facebook e Instagram em um estúdio unificado.

  • Redator com IA:
  Transforme qualquer ideia ou tema técnico em postagens envolventes, respeitando limites de caracteres e estilos de hashtags. Escolha entre 5 tons: Profissional, Engajador, Técnico, Descontraído ou Inspirador.

  • Fila e Aprovação com 1 Toque:
  Revise rascunhos automatizados com agilidade. Aprove com um clique, rejeite ou faça ajustes rápidos com refinamento de IA.

  • Agendamento Inteligente:
  Agende publicações para horários estratégicos com atalhos rápidos ou configure disparos diários automáticos.

  • Métricas e Analytics:
  Acompanhe o total de posts publicados, rascunhos na fila, taxas de sucesso e engajamento em um painel visual moderno.

  • Sincronização em Nuvem:
  Integrado ao ecossistema Aldeon com sincronização instantânea entre a plataforma web e o app mobile.
  ```

### 1.4 Categorization & Tags
- **Application Category:** Productivity (Secondary: Business)
- **Tags:** Productivity, Social Networking, Content Creator, AI, Marketing, Automation

---

## 2. Google Play Policy & Questionnaire Answers

### 2.1 App Access
- **Option:** `All functionality is available without special access` (or provide reviewer test credentials).

### 2.2 Ads
- **Option:** `No, my app does not contain ads`.

### 2.3 Content Ratings
- **Category:** `Utility, Productivity, Communication, or Other`
- **Violence:** No
- **Sexuality:** No
- **Language / Profanity:** No
- **Controlled Substance References:** No
- **User-Generated Content:** Yes (Creators compose and publish their own text and photos to social media)
- **Result:** Rated for 3+ / PEGI 3 / Everyone.

### 2.4 Target Audience & Content
- **Target Age Group:** 18 and over (Content creators, professionals)
- **Appeal to Children:** No

### 2.5 Data Safety Disclosures
- **Does your app collect or share user data?** Yes.
- **Data Types Collected:**
  1. **Personal Info:** Name, Email address (Account management, Authentication via Firebase).
  2. **Photos and Videos:** Photos (Optional, only when user attaches images to posts).
  3. **Financial Info:** Purchase history (Optional, handled securely via Google Play Billing / RevenueCat).
  4. **App Activity:** App interactions (Analytics, post scheduling).
- **Data Security Practices:**
  - Data is encrypted in transit (HTTPS / TLS 1.3).
  - Users can request account and data deletion directly within the app (Settings -> Delete Account).

---

## 3. Automated EAS Build & Submit Commands

```bash
# 1. Build production Android App Bundle (AAB)
eas build --platform android --profile production

# 2. Automated submit to Google Play Console Internal Track
eas submit --platform android --profile production
```
