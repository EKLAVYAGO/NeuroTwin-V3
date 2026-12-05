import type { CandidateProfile } from './store';

export const mockCandidates: CandidateProfile[] = [
  {
    id: '00000000-0000-4000-8000-000000001234',
    candidateName: 'Alice Chen',
    currentRole: 'Senior Backend Engineer',
    yearsOfExperience: 6,
    pipelineStatus: 'Applied',
    fileName: 'Alice_Chen_Resume.pdf',
    resumeText:
      'Senior Backend Engineer experienced in distributed systems, Go, and Kafka. Led migration from monorepo to microservices.',
    fullTranscript: `Question 1 [Technical]: Detail your most complex project.\nAnswer: I redesigned our core payment gateway using Go and gRPC, reducing latency by 45%.\n\nQuestion 2 [Behavioral]: Describe a conflict with leadership.\nAnswer: My manager wanted to skip writing tests to ship faster. I compromised by writing critical path tests and deferring edge cases to a fast follow, protecting system stability while meeting the deadline.`,
    githubUsername: 'gaearon',
    githubData:
      'alice-backend\nGo • 15 repositories • 422 stars\nCore contributor to open source distributed cache.',
    candidateKnowledgeBase:
      '=== RESUME ===\nSenior Backend Engineer experienced in distributed systems, Go, and Kafka. Led migration from monorepo to microservices.\n\n=== GITHUB COMMITS & REPOSITORIES ===\nalice-backend\nGo • 15 repositories • 422 stars\nCore contributor to open source distributed cache.\n\n=== COMPREHENSIVE INTERVIEW TRANSCRIPT ===\nQuestion 1 [Technical]: Detail your most complex project.\nAnswer: I redesigned our core payment gateway using Go and gRPC, reducing latency by 45%.\n\nQuestion 2 [Behavioral]: Describe a conflict with leadership.\nAnswer: My manager wanted to skip writing tests to ship faster. I compromised by writing critical path tests and deferring edge cases to a fast follow, protecting system stability while meeting the deadline.',
    uploadedAt: new Date(Date.now() - 86400000).toISOString(),
    wordCount: 112,
  },
  {
    id: '00000000-0000-4000-8000-000000005678',
    candidateName: 'Bob Martinez',
    currentRole: 'Frontend Architect',
    yearsOfExperience: 8,
    pipelineStatus: 'Applied',
    fileName: 'Bob_Martinez_Frontend.pdf',
    resumeText:
      'Frontend Architect. 8 years React experience, deep knowledge of Next.js, Framer Motion, and WebGL.',
    fullTranscript: `Question 1 [Technical]: Explain a controversial design decision.\nAnswer: I insisted on moving our SPA to SSR with Next.js despite team pushback. It ultimately improved our SEO by 300% and reduced initial load time.\n\nQuestion 2 [Behavioral]: What drives you?\nAnswer: I am absolutely obsessed with creating pixel-perfect, 60fps animations. Even a tiny frame drop bothers me.`,
    githubUsername: 'torvalds',
    githubData:
      'bobweb\nTypeScript • 21 repositories • 120 stars\nReact transition library author.',
    candidateKnowledgeBase:
      '=== RESUME ===\nFrontend Architect. 8 years React experience, deep knowledge of Next.js, Framer Motion, and WebGL.\n\n=== GITHUB COMMITS & REPOSITORIES ===\nbobweb\nTypeScript • 21 repositories • 120 stars\nReact transition library author.\n\n=== COMPREHENSIVE INTERVIEW TRANSCRIPT ===\nQuestion 1 [Technical]: Explain a controversial design decision.\nAnswer: I insisted on moving our SPA to SSR with Next.js despite team pushback. It ultimately improved our SEO by 300% and reduced initial load time.\n\nQuestion 2 [Behavioral]: What drives you?\nAnswer: I am absolutely obsessed with creating pixel-perfect, 60fps animations. Even a tiny frame drop bothers me.',
    uploadedAt: new Date(Date.now() - 172800000).toISOString(),
    wordCount: 105,
  },
  {
    id: '00000000-0000-4000-8000-000000009012',
    candidateName: 'Charlie Davis',
    currentRole: 'DevOps & SRE Manager',
    yearsOfExperience: 7,
    pipelineStatus: 'Applied',
    fileName: 'Charlie_Davis_DevOps.pdf',
    resumeText:
      'DevOps & SRE Manager. Kubernetes, Terraform, AWS. Managed infrastructure for $2M ARR SaaS platform.',
    fullTranscript: `Question 1 [Technical]: How do you handle scaling?\nAnswer: I implemented an auto-scaling cluster on K8s that scales pods based on custom metrics like queue depth, not just CPU.\n\nQuestion 2 [Behavioral]: Where will you make an impact?\nAnswer: I want to completely automate the CI/CD pipeline so developers never have to think about deployments again.`,
    githubUsername: 'kelseyhightower',
    githubData:
      'charlie-ops\nHCL • 9 repositories • 45 stars\nTerraform modules collection.',
    candidateKnowledgeBase:
      '=== RESUME ===\nDevOps & SRE Manager. Kubernetes, Terraform, AWS. Managed infrastructure for $2M ARR SaaS platform.\n\n=== GITHUB COMMITS & REPOSITORIES ===\ncharlie-ops\nHCL • 9 repositories • 45 stars\nTerraform modules collection.\n\n=== COMPREHENSIVE INTERVIEW TRANSCRIPT ===\nQuestion 1 [Technical]: How do you handle scaling?\nAnswer: I implemented an auto-scaling cluster on K8s that scales pods based on custom metrics like queue depth, not just CPU.\n\nQuestion 2 [Behavioral]: Where will you make an impact?\nAnswer: I want to completely automate the CI/CD pipeline so developers never have to think about deployments again.',
    uploadedAt: new Date(Date.now() - 259200000).toISOString(),
    wordCount: 98,
  },
  {
    id: '00000000-0000-4000-8000-000000003456',
    candidateName: 'Diana Prince',
    currentRole: 'Lead Data Scientist',
    yearsOfExperience: 7,
    pipelineStatus: 'Applied',
    fileName: 'Diana_Prince_Data.pdf',
    resumeText:
      'Lead Data Scientist. PyTorch, Transformer Models, NLP. Built recommendation engine increasing engagement by 40%.',
    fullTranscript: `Question 1 [Technical]: Describe your models.\nAnswer: I built a multi-modal RAG architecture using LangChain and open-source embedding models to reduce our OpenAI costs by 60%.\n\nQuestion 2 [Behavioral]: Conflict resolution?\nAnswer: Product wanted to launch the AI immediately. I proved statistically that the hallucination rate was unsafe, delaying launch by 2 weeks but preventing a PR disaster.`,
    githubUsername: 'karpathy',
    githubData:
      'diana-ai\nPython • 34 repositories • 890 stars\nOpen source NLP evaluation framework.',
    candidateKnowledgeBase:
      '=== RESUME ===\nLead Data Scientist. PyTorch, Transformer Models, NLP. Built recommendation engine increasing engagement by 40%.\n\n=== GITHUB COMMITS & REPOSITORIES ===\ndiana-ai\nPython • 34 repositories • 890 stars\nOpen source NLP evaluation framework.\n\n=== COMPREHENSIVE INTERVIEW TRANSCRIPT ===\nQuestion 1 [Technical]: Describe your models.\nAnswer: I built a multi-modal RAG architecture using LangChain and open-source embedding models to reduce our OpenAI costs by 60%.\n\nQuestion 2 [Behavioral]: Conflict resolution?\nAnswer: Product wanted to launch the AI immediately. I proved statistically that the hallucination rate was unsafe, delaying launch by 2 weeks but preventing a PR disaster.',
    uploadedAt: new Date(Date.now() - 345600000).toISOString(),
    wordCount: 109,
  },
];
