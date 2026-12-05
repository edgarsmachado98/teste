import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ScoreBreakdown {
  skills: number;
  location: number;
  salary: number;
  experience: number;
  education: number;
  availability: number;
  total: number;
}

export interface RankedCandidate {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  whatsapp: string | null;
  city: string | null;
  state: string | null;
  skills: string[];
  experienceYears: number | null;
  education: any;
  experience: any;
  salaryExpectation: number | null;
  availabilityDate: string | null;
  linkedinUrl: string | null;
  source: string;
  isPCD: boolean;
  languages: any;
  createdAt: Date;
  score: ScoreBreakdown;
  matchReasons: string[];
  alreadyApplied: boolean;
}

@Injectable()
export class ScreeningService {
  constructor(private prisma: PrismaService) {}

  async rankCandidatesForJob(
    jobId: string,
    organizationId: string,
  ): Promise<{ job: any; candidates: RankedCandidate[] }> {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });

    if (!job) {
      throw new NotFoundException('Vaga nao encontrada');
    }

    const candidates = await this.prisma.candidate.findMany({
      where: { organizationId },
      include: {
        jobs: {
          where: { jobId },
          select: { id: true },
        },
      },
    });

    const jobKeywords = this.extractKeywords(
      `${job.title} ${job.requirements} ${job.description}`,
    );

    const ranked: RankedCandidate[] = candidates.map((candidate) => {
      const score = this.calculateScore(candidate, job, jobKeywords);
      const matchReasons = this.getMatchReasons(candidate, job, jobKeywords);

      return {
        id: candidate.id,
        name: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        whatsapp: candidate.whatsapp,
        city: candidate.city,
        state: candidate.state,
        skills: candidate.skills,
        experienceYears: candidate.experienceYears,
        education: candidate.education,
        experience: candidate.experience,
        salaryExpectation: candidate.salaryExpectation,
        availabilityDate: candidate.availabilityDate,
        linkedinUrl: candidate.linkedinUrl,
        source: candidate.source,
        isPCD: candidate.isPCD,
        languages: candidate.languages,
        createdAt: candidate.createdAt,
        score,
        matchReasons,
        alreadyApplied: candidate.jobs.length > 0,
      };
    });

    ranked.sort((a, b) => b.score.total - a.score.total);

    return {
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        location: job.location,
        requirements: job.requirements,
        workMode: job.workMode,
        contractType: job.contractType,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        status: job.status,
      },
      candidates: ranked,
    };
  }

  private extractKeywords(text: string): string[] {
    const stopWords = new Set([
      'de', 'da', 'do', 'em', 'para', 'com', 'por', 'uma', 'um', 'os', 'as',
      'no', 'na', 'ao', 'ou', 'que', 'se', 'e', 'o', 'a', 'is', 'the', 'and',
      'of', 'to', 'in', 'for', 'with', 'on', 'at', 'by', 'an', 'be', 'are',
      'as', 'from', 'not', 'but', 'we', 'our', 'you', 'it', 'this', 'that',
      'will', 'can', 'has', 'have', 'ser', 'ter', 'como', 'mais', 'sobre',
      'entre', 'ate', 'dos', 'das', 'nos', 'nas', 'pelo', 'pela', 'sua',
      'seu', 'seus', 'suas', 'etc', 'area', 'anos', 'experiencia',
    ]);

    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9\s+#.]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w))
      .filter((v, i, a) => a.indexOf(v) === i);
  }

  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
  }

  private calculateScore(candidate: any, job: any, jobKeywords: string[]): ScoreBreakdown {
    const skills = this.scoreSkills(candidate, jobKeywords);
    const location = this.scoreLocation(candidate, job);
    const salary = this.scoreSalary(candidate, job);
    const experience = this.scoreExperience(candidate, job, jobKeywords);
    const education = this.scoreEducation(candidate, job, jobKeywords);
    const availability = this.scoreAvailability(candidate);

    const weights = {
      skills: 0.35,
      location: 0.10,
      salary: 0.15,
      experience: 0.25,
      education: 0.10,
      availability: 0.05,
    };

    const total = Math.round(
      skills * weights.skills +
      location * weights.location +
      salary * weights.salary +
      experience * weights.experience +
      education * weights.education +
      availability * weights.availability,
    );

    return {
      skills: Math.round(skills),
      location: Math.round(location),
      salary: Math.round(salary),
      experience: Math.round(experience),
      education: Math.round(education),
      availability: Math.round(availability),
      total,
    };
  }

  private scoreSkills(candidate: any, jobKeywords: string[]): number {
    if (!candidate.skills || candidate.skills.length === 0 || jobKeywords.length === 0) {
      return 0;
    }

    const candidateSkills = candidate.skills.map((s: string) => this.normalizeText(s));
    let matchCount = 0;

    for (const keyword of jobKeywords) {
      const normalizedKeyword = this.normalizeText(keyword);
      for (const skill of candidateSkills) {
        if (
          skill.includes(normalizedKeyword) ||
          normalizedKeyword.includes(skill)
        ) {
          matchCount++;
          break;
        }
      }
    }

    const experienceTexts = Array.isArray(candidate.experience)
      ? candidate.experience.map((e: any) =>
          this.normalizeText(`${e.title || ''} ${e.description || ''}`),
        )
      : [];

    for (const keyword of jobKeywords) {
      const nk = this.normalizeText(keyword);
      if (experienceTexts.some((t: string) => t.includes(nk))) {
        matchCount += 0.5;
      }
    }

    const ratio = matchCount / jobKeywords.length;
    return Math.min(100, ratio * 100);
  }

  private scoreLocation(candidate: any, job: any): number {
    if (job.workMode === 'remoto') return 100;
    if (!job.location || !candidate.city) return 50;

    const jobLoc = this.normalizeText(job.location);
    const candidateCity = this.normalizeText(candidate.city);
    const candidateState = candidate.state ? this.normalizeText(candidate.state) : '';

    if (jobLoc.includes(candidateCity)) return 100;
    if (candidateState && jobLoc.includes(candidateState)) return 70;
    if (job.workMode === 'hibrido') return 40;

    return 20;
  }

  private scoreSalary(candidate: any, job: any): number {
    if (!candidate.salaryExpectation) return 60;
    if (!job.salaryMin && !job.salaryMax) return 60;

    const expectation = candidate.salaryExpectation;
    const min = job.salaryMin || 0;
    const max = job.salaryMax || min * 2;

    if (expectation >= min && expectation <= max) return 100;
    if (expectation < min) {
      const diff = (min - expectation) / min;
      return diff < 0.2 ? 80 : 90;
    }
    // Expectation above max
    const overPercent = (expectation - max) / max;
    if (overPercent <= 0.1) return 80;
    if (overPercent <= 0.2) return 60;
    if (overPercent <= 0.3) return 40;
    return 20;
  }

  private scoreExperience(candidate: any, job: any, jobKeywords: string[]): number {
    let score = 0;

    if (candidate.experienceYears != null) {
      if (candidate.experienceYears >= 5) score += 40;
      else if (candidate.experienceYears >= 3) score += 30;
      else if (candidate.experienceYears >= 1) score += 20;
      else score += 10;
    }

    if (Array.isArray(candidate.experience) && candidate.experience.length > 0) {
      const experienceKeywords = candidate.experience.map((e: any) =>
        this.normalizeText(`${e.title || ''} ${e.company || ''} ${e.description || ''}`),
      );

      let relevantExp = 0;
      for (const keyword of jobKeywords) {
        const nk = this.normalizeText(keyword);
        if (experienceKeywords.some((t: string) => t.includes(nk))) {
          relevantExp++;
        }
      }

      const relevanceRatio = jobKeywords.length > 0 ? relevantExp / jobKeywords.length : 0;
      score += Math.min(60, relevanceRatio * 100);
    }

    return Math.min(100, score);
  }

  private scoreEducation(candidate: any, job: any, jobKeywords: string[]): number {
    if (!Array.isArray(candidate.education) || candidate.education.length === 0) {
      return 10;
    }

    const levels: Record<string, number> = {
      'doutorado': 100,
      'mestrado': 90,
      'mba': 85,
      'pos-graduacao': 80,
      'graduacao': 70,
      'tecnologico': 60,
      'tecnico': 50,
      'ensino medio': 30,
      'ensino fundamental': 15,
    };

    let maxLevel = 0;
    let relevanceBonus = 0;

    for (const ed of candidate.education) {
      const degree = this.normalizeText(ed.degree || '');
      for (const [key, value] of Object.entries(levels)) {
        if (degree.includes(this.normalizeText(key)) && value > maxLevel) {
          maxLevel = value;
        }
      }

      const institution = this.normalizeText(`${ed.degree || ''} ${ed.institution || ''}`);
      for (const keyword of jobKeywords) {
        if (institution.includes(this.normalizeText(keyword))) {
          relevanceBonus += 10;
          break;
        }
      }
    }

    return Math.min(100, maxLevel + relevanceBonus);
  }

  private scoreAvailability(candidate: any): number {
    if (!candidate.availabilityDate) return 50;
    const map: Record<string, number> = {
      'imediata': 100,
      '15dias': 80,
      '30dias': 60,
      '60dias': 40,
      '90dias': 20,
    };
    return map[candidate.availabilityDate] || 50;
  }

  private getMatchReasons(candidate: any, job: any, jobKeywords: string[]): string[] {
    const reasons: string[] = [];

    if (candidate.skills && candidate.skills.length > 0) {
      const candidateSkills = candidate.skills.map((s: string) => this.normalizeText(s));
      const matched = jobKeywords.filter((kw) => {
        const nk = this.normalizeText(kw);
        return candidateSkills.some((s: string) => s.includes(nk) || nk.includes(s));
      });
      if (matched.length > 0) {
        reasons.push(`Skills: ${matched.slice(0, 5).join(', ')}`);
      }
    }

    if (job.workMode === 'remoto') {
      reasons.push('Vaga remota - localidade compativel');
    } else if (candidate.city && job.location) {
      const jobLoc = this.normalizeText(job.location);
      if (jobLoc.includes(this.normalizeText(candidate.city))) {
        reasons.push(`Mesma cidade: ${candidate.city}`);
      }
    }

    if (candidate.salaryExpectation && (job.salaryMin || job.salaryMax)) {
      const max = job.salaryMax || job.salaryMin * 2;
      if (candidate.salaryExpectation <= max) {
        reasons.push('Pretensao salarial dentro da faixa');
      }
    }

    if (candidate.experienceYears != null && candidate.experienceYears >= 3) {
      reasons.push(`${candidate.experienceYears} anos de experiencia`);
    }

    if (candidate.availabilityDate === 'imediata') {
      reasons.push('Disponibilidade imediata');
    }

    if (candidate.isPCD) {
      reasons.push('PCD');
    }

    return reasons;
  }

  async shortlistCandidate(
    jobId: string,
    candidateId: string,
    organizationId: string,
  ) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, organizationId },
    });
    if (!job) throw new NotFoundException('Vaga nao encontrada');

    const candidate = await this.prisma.candidate.findFirst({
      where: { id: candidateId, organizationId },
    });
    if (!candidate) throw new NotFoundException('Candidato nao encontrado');

    const existing = await this.prisma.candidateJob.findFirst({
      where: { candidateId, jobId },
    });
    if (existing) {
      return { message: 'Candidato ja esta no pipeline desta vaga', candidateJob: existing };
    }

    let firstStage = await this.prisma.pipelineStage.findFirst({
      where: { organizationId, jobId },
      orderBy: { order: 'asc' },
    });

    if (!firstStage) {
      firstStage = await this.prisma.pipelineStage.findFirst({
        where: { organizationId, jobId: null, isDefault: true },
        orderBy: { order: 'asc' },
      });
    }

    if (!firstStage) {
      throw new NotFoundException('Nenhuma etapa de pipeline encontrada');
    }

    const candidateJob = await this.prisma.candidateJob.create({
      data: {
        candidateId,
        jobId,
        stageId: firstStage.id,
        notes: 'Aprovado na triagem - adicionado ao pipeline',
      },
      include: {
        candidate: { select: { name: true, email: true } },
        stage: { select: { name: true } },
      },
    });

    await this.prisma.stageHistory.create({
      data: {
        candidateJobId: candidateJob.id,
        toStageId: firstStage.id,
        notes: 'Candidato aprovado na triagem automatica',
      },
    });

    return { message: 'Candidato adicionado ao pipeline', candidateJob };
  }
}
