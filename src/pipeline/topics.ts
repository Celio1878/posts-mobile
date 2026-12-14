export interface TopicSource {
  type: 'rss' | 'arxiv' | 'github_trending' | 'html';
  url: string;
}

export interface TopicDefinition {
  key: string;
  label: string;
  angle: string;
  sources: TopicSource[];
}

export const BUILTIN_TOPICS: TopicDefinition[] = [
  {
    key: 'ai',
    label: 'Artificial Intelligence',
    angle: 'breakthroughs, model releases and applied AI use cases',
    sources: [
      { type: 'rss', url: 'https://towardsdatascience.com/feed' },
      { type: 'rss', url: 'https://openai.com/blog/rss.xml' },
      {
        type: 'arxiv',
        url: 'https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=3',
      },
    ],
  },
  {
    key: 'ai_engineering',
    label: 'AI Engineering',
    angle: 'LLMOps, RAG architecture, agent orchestration, model optimization, and production pipelines',
    sources: [
      { type: 'rss', url: 'https://towardsdatascience.com/feed' },
      { type: 'rss', url: 'https://huggingface.co/blog/feed.xml' },
      { type: 'rss', url: 'https://www.anyscale.com/blog/rss.xml' },
      {
        type: 'arxiv',
        url: 'https://export.arxiv.org/api/query?search_query=(cat:cs.SE+OR+cat:cs.DC)+AND+ti:(LLM+OR+agent+OR+pipeline)&sortBy=submittedDate&sortOrder=descending&max_results=5',
      },
    ],
  },
  {
    key: 'data_engineering',
    label: 'Data Engineering',
    angle: 'pipelines, lakehouses, streaming, dbt, Spark and modern data stack',
    sources: [
      { type: 'rss', url: 'https://www.databricks.com/blog/feed' },
      { type: 'rss', url: 'https://airbyte.com/blog/rss.xml' },
    ],
  },
  {
    key: 'prompt_engineering',
    label: 'Prompt Engineering',
    angle: 'prompting techniques, evals, RAG and agent design',
    sources: [
      { type: 'rss', url: 'https://www.promptingguide.ai/rss.xml' },
      {
        type: 'arxiv',
        url: 'https://export.arxiv.org/api/query?search_query=all:%22prompt+engineering%22&sortBy=submittedDate&sortOrder=descending&max_results=3',
      },
    ],
  },
  {
    key: 'data_structures',
    label: 'Data Structures & Algorithms',
    angle: 'elegant data structures, complexity analysis and algorithmic insights',
    sources: [
      {
        type: 'arxiv',
        url: 'https://export.arxiv.org/api/query?search_query=cat:cs.DS&sortBy=submittedDate&sortOrder=descending&max_results=3',
      },
    ],
  },
  {
    key: 'quantum_computing',
    label: 'Quantum Computing',
    angle: 'qubits, error correction, hardware milestones and quantum algorithms',
    sources: [
      {
        type: 'arxiv',
        url: 'https://export.arxiv.org/api/query?search_query=cat:quant-ph&sortBy=submittedDate&sortOrder=descending&max_results=3',
      },
      { type: 'rss', url: 'https://quantumzeitgeist.com/feed/' },
    ],
  },
  {
    key: 'be_your_stories',
    label: 'Be Your Stories',
    angle: 'serialized storytelling craft, audience building for indie writers, creator economy insights, and digital publishing',
    sources: [
      { type: 'html', url: 'https://beyourstories.com' },
      { type: 'rss', url: 'https://www.janefriedman.com/blog/feed/' },
      { type: 'rss', url: 'https://thecreativeindependent.com/feed/' },
      { type: 'rss', url: 'https://selfpublishingadvice.org/feed/' },
      { type: 'rss', url: 'https://blog.draft2digital.com/feed/' },
    ],
  },
  {
    key: 'career_growth',
    label: 'Career Growth',
    angle: 'engineering leadership, scaling technical hard skills, architectural influence, and high-impact soft skills',
    sources: [
      { type: 'rss', url: 'https://newsletter.pragmaticengineer.com/feed' },
      { type: 'rss', url: 'https://charity.wtf/feed/' },
      { type: 'rss', url: 'https://www.leaddev.com/rss.xml' },
      { type: 'rss', url: 'https://www.swyx.io/rss.xml' },
      { type: 'rss', url: 'https://www.refactoring.club/feed' },
    ],
  },
  {
    key: 'github',
    label: 'GitHub & Open Source',
    angle: 'trending repos, OSS releases and developer workflow tips',
    sources: [
      {
        type: 'github_trending',
        url: 'https://api.github.com/search/repositories?q=created:>{since}&sort=stars&order=desc',
      },
    ],
  },
  {
    key: 'cloud_computing',
    label: 'Cloud Computing',
    angle: 'AWS, GCP, Azure news, serverless patterns and FinOps',
    sources: [
      { type: 'rss', url: 'https://aws.amazon.com/blogs/aws/feed/' },
      { type: 'rss', url: 'https://cloud.google.com/blog/rss' },
    ],
  },
];

export const BUILTIN_TOPIC_KEYS = BUILTIN_TOPICS.map((t) => t.key);

export function getTopicDefinition(key: string): TopicDefinition | undefined {
  return BUILTIN_TOPICS.find((t) => t.key === key);
}
