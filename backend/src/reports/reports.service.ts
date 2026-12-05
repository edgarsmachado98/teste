import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getFullReport(organizationId: string) {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      totalJobs,
      openJobs,
      closedJobs,
      totalCandidates,
      newCandidatesThisMonth,
      newCandidatesLastMonth,
      totalInterviews,
      completedInterviews,
      scheduledInterviews,
      totalEvaluations,
      approvedEvaluations,
      rejectedEvaluations,
      totalOffers,
      acceptedOffers,
      rejectedOffers,
      sentOffers,
      candidatesBySource,
      candidatesByStage,
      jobsByStatus,
      interviewsByType,
      candidatesPerMonth,
      offersPerMonth,
      jobsByDepartment,
      avgRatings,
    ] = await Promise.all([
      this.prisma.job.count({ where: { organizationId } }),
      this.prisma.job.count({ where: { organizationId, status: 'OPEN' } }),
      this.prisma.job.count({ where: { organizationId, status: 'CLOSED' } }),
      this.prisma.candidate.count({ where: { organizationId } }),
      this.prisma.candidate.count({ where: { organizationId, createdAt: { gte: thisMonthStart } } }),
      this.prisma.candidate.count({ where: { organizationId, createdAt: { gte: lastMonthStart, lt: thisMonthStart } } }),
      this.prisma.interview.count({ where: { organizationId } }),
      this.prisma.interview.count({ where: { organizationId, status: 'COMPLETED' } }),
      this.prisma.interview.count({ where: { organizationId, status: 'SCHEDULED' } }),
      this.prisma.evaluation.count({ where: { organizationId } }),
      this.prisma.evaluation.count({ where: { organizationId, result: 'APPROVED' } }),
      this.prisma.evaluation.count({ where: { organizationId, result: 'REJECTED' } }),
      this.prisma.offer.count({ where: { organizationId } }),
      this.prisma.offer.count({ where: { organizationId, status: 'ACCEPTED' } }),
      this.prisma.offer.count({ where: { organizationId, status: 'REJECTED' } }),
      this.prisma.offer.count({ where: { organizationId, status: 'SENT' } }),
      this.prisma.candidate.groupBy({
        by: ['source'],
        where: { organizationId },
        _count: { id: true },
      }),
      this.getCandidatesByStage(organizationId),
      this.prisma.job.groupBy({
        by: ['status'],
        where: { organizationId },
        _count: { id: true },
      }),
      this.prisma.interview.groupBy({
        by: ['type'],
        where: { organizationId },
        _count: { id: true },
      }),
      this.getCandidatesPerMonth(organizationId, sixMonthsAgo),
      this.getOffersPerMonth(organizationId, sixMonthsAgo),
      this.prisma.job.groupBy({
        by: ['department'],
        where: { organizationId, department: { not: null } },
        _count: { id: true },
      }),
      this.prisma.evaluation.aggregate({
        where: { organizationId, rating: { not: null } },
        _avg: { rating: true },
      }),
    ]);

    const candidateGrowth = newCandidatesLastMonth > 0
      ? Math.round(((newCandidatesThisMonth - newCandidatesLastMonth) / newCandidatesLastMonth) * 100)
      : null;

    const offerAcceptanceRate = (acceptedOffers + rejectedOffers) > 0
      ? Math.round((acceptedOffers / (acceptedOffers + rejectedOffers)) * 100)
      : null;

    const interviewCompletionRate = totalInterviews > 0
      ? Math.round((completedInterviews / totalInterviews) * 100)
      : null;

    const evaluationApprovalRate = (approvedEvaluations + rejectedEvaluations) > 0
      ? Math.round((approvedEvaluations / (approvedEvaluations + rejectedEvaluations)) * 100)
      : null;

    return {
      overview: {
        totalJobs,
        openJobs,
        closedJobs,
        totalCandidates,
        newCandidatesThisMonth,
        candidateGrowth,
        totalInterviews,
        completedInterviews,
        scheduledInterviews,
        interviewCompletionRate,
        totalEvaluations,
        evaluationApprovalRate,
        avgRating: avgRatings._avg.rating ? Math.round(avgRatings._avg.rating * 10) / 10 : null,
        totalOffers,
        acceptedOffers,
        sentOffers,
        offerAcceptanceRate,
      },
      charts: {
        candidatesBySource: candidatesBySource.map(c => ({
          source: c.source,
          count: c._count.id,
        })),
        candidatesByStage,
        jobsByStatus: jobsByStatus.map(j => ({
          status: j.status,
          count: j._count.id,
        })),
        interviewsByType: interviewsByType.map(i => ({
          type: i.type,
          count: i._count.id,
        })),
        candidatesPerMonth,
        offersPerMonth,
        jobsByDepartment: jobsByDepartment
          .filter(j => j.department)
          .map(j => ({
            department: j.department!,
            count: j._count.id,
          }))
          .sort((a, b) => b.count - a.count),
      },
    };
  }

  private async getCandidatesByStage(organizationId: string) {
    const stages = await this.prisma.pipelineStage.findMany({
      where: { organizationId, isDefault: true, jobId: null },
      orderBy: { order: 'asc' },
    });
    const counts = await this.prisma.candidateJob.groupBy({
      by: ['stageId'],
      where: { job: { organizationId } },
      _count: { id: true },
    });
    return stages.map(s => ({
      stage: s.name,
      color: s.color,
      count: counts.find(c => c.stageId === s.id)?._count.id || 0,
    }));
  }

  private async getCandidatesPerMonth(organizationId: string, since: Date) {
    const candidates = await this.prisma.candidate.findMany({
      where: { organizationId, createdAt: { gte: since } },
      select: { createdAt: true },
    });
    return this.groupByMonth(candidates.map(c => c.createdAt));
  }

  private async getOffersPerMonth(organizationId: string, since: Date) {
    const offers = await this.prisma.offer.findMany({
      where: { organizationId, createdAt: { gte: since } },
      select: { createdAt: true, status: true },
    });
    const all = this.groupByMonth(offers.map(o => o.createdAt));
    const accepted = this.groupByMonth(
      offers.filter(o => o.status === 'ACCEPTED').map(o => o.createdAt),
    );
    return all.map(m => ({
      month: m.month,
      total: m.count,
      accepted: accepted.find(a => a.month === m.month)?.count || 0,
    }));
  }

  private groupByMonth(dates: Date[]): { month: string; count: number }[] {
    const months: Record<string, number> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[key] = 0;
    }
    for (const date of dates) {
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (key in months) months[key]++;
    }
    const labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return Object.entries(months).map(([key, count]) => ({
      month: labels[parseInt(key.split('-')[1]) - 1],
      count,
    }));
  }
}
