export type Plan = 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';
export type UserRole = 'ADMIN' | 'RECRUITER' | 'MANAGER' | 'VIEWER';
export type ContractType = 'CLT' | 'PJ' | 'TEMPORARY' | 'INTERNSHIP' | 'FREELANCER';
export type JobStatus = 'DRAFT' | 'OPEN' | 'PAUSED' | 'CLOSED' | 'CANCELLED';
export type CandidateSource = 'EMAIL' | 'LINKEDIN' | 'INFOJOBS' | 'INDEED' | 'WEBSITE' | 'REFERRAL' | 'MANUAL';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  document?: string;
  logo?: string;
  plan: Plan;
  emailInbox?: string;
  createdAt: string;
  _count?: {
    users: number;
    jobs: number;
    candidates: number;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  requirements: string;
  responsibilities?: string;
  location?: string;
  workMode?: string;
  salaryMin?: number;
  salaryMax?: number;
  contractType: ContractType;
  department?: string;
  numberOfPositions: number;
  status: JobStatus;
  organizationId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  _count?: {
    candidates: number;
  };
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string;
  linkedinUrl?: string;
  city?: string;
  state?: string;
  resumeUrl?: string;
  skills: string[];
  experienceYears?: number;
  education?: any[];
  experience?: any[];
  source: CandidateSource;
  createdAt: string;
  jobs?: CandidateJobInfo[];
  _count?: {
    jobs: number;
  };
}

export interface CandidateJobInfo {
  id: string;
  jobId: string;
  stageId: string;
  rating?: number;
  notes?: string;
  appliedAt: string;
  job?: { title: string };
  stage?: { name: string; color: string };
}

export interface PipelineStage {
  id: string;
  name: string;
  description?: string;
  order: number;
  color: string;
  isDefault: boolean;
  jobId?: string;
  candidates?: CandidateJobWithDetails[];
}

export interface CandidateJobWithDetails {
  id: string;
  candidateId: string;
  rating?: number;
  notes?: string;
  appliedAt: string;
  candidate: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    linkedinUrl?: string;
    skills?: string[];
  };
}

export interface StageHistory {
  id: string;
  toStage: { name: string; color: string };
  movedBy?: { name: string };
  notes?: string;
  movedAt: string;
}

export interface DashboardData {
  totalJobs: number;
  openJobs: number;
  totalCandidates: number;
  newCandidatesThisMonth: number;
  candidatesByStage: { stage: string; color: string; count: number }[];
}

export interface AuthResponse {
  access_token: string;
  user: User;
  organization: Organization;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  totalPages: number;
}
