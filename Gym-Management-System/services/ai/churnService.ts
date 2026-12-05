// ============================================================
// Churn Risk Service — Pluggable Rule-Based Scorer (Phase 1)
// Designed with a clean ChurnScorer interface so Phase 2 can swap
// in an ML model (e.g. Logistic Regression / XGBoost microservice)
// without changing the feature pipeline or API response contract.
// ============================================================
import Attendance from '../../models/Attendance';
import Subscription from '../../models/Subscription';
import '../../models/Member';
import '../../models/SubscriptionPlan';

export type RiskLevel = 'low' | 'medium' | 'high';

/** Standardized feature vector passed to any scorer (Rule-Based or ML) */
export interface MemberChurnFeatures {
  memberId: string;
  name: string;
  shiftType: string;
  planName: string;
  subscriptionAgeDays: number;
  daysSinceLastVisit: number | null; // null if the member never checked in
  visitsLast7Days: number;
  avgWeeklyVisitsPrev4Weeks: number;
  weeklyDropPercent: number;
  daysUntilExpiry: number;
  totalSubscriptionsCount: number;
}

export interface ChurnScoreOutput {
  score: number; // 0..100
  riskLevel: RiskLevel;
  reasons: string[];
}

export interface ChurnScorer {
  readonly modelName: string;
  score(features: MemberChurnFeatures): ChurnScoreOutput;
}

/**
 * Phase 1 Rule-Based Churn Scorer.
 * Replace this implementation with an MLChurnScorer in Phase 2 via setChurnScorer().
 */
export class RuleBasedChurnScorer implements ChurnScorer {
  readonly modelName = 'rule-based-v1';

  score(f: MemberChurnFeatures): ChurnScoreOutput {
    let score = 0;
    const reasons: string[] = [];

    // 1. Inactivity / Days since last visit
    if (f.daysSinceLastVisit === null) {
      if (f.subscriptionAgeDays >= 7) {
        score += 40;
        reasons.push('لم يسجل أي حضور منذ بداية الاشتراك');
      } else {
        score += 10;
        reasons.push('عضو جديد ولم يحضر بعد');
      }
    } else if (f.daysSinceLastVisit > 14) {
      score += 40;
      reasons.push(`لم يحضر منذ ${f.daysSinceLastVisit} يوم`);
    } else if (f.daysSinceLastVisit >= 7) {
      score += 20;
      reasons.push(`غائب منذ ${f.daysSinceLastVisit} أيام`);
    }

    // 2. Drop in weekly visits vs. previous 4 weeks average (only if baseline >= 1/week and >= 21 days old)
    if (f.subscriptionAgeDays >= 21 && f.avgWeeklyVisitsPrev4Weeks >= 1) {
      if (f.weeklyDropPercent >= 50) {
        score += 20;
        reasons.push(`انخفاض الحضور الأسبوعي بنسبة ${f.weeklyDropPercent}%`);
      } else if (f.weeklyDropPercent >= 25) {
        score += 10;
        reasons.push(`تراجع الزيارات الأسبوعية بنسبة ${f.weeklyDropPercent}%`);
      }
    }

    // 3. Days until current subscription expires
    if (f.daysUntilExpiry <= 3) {
      score += 25;
      reasons.push(
        f.daysUntilExpiry === 0
          ? 'الاشتراك ينتهي اليوم'
          : `الاشتراك ينتهي خلال ${f.daysUntilExpiry} ${f.daysUntilExpiry <= 2 ? 'يوم' : 'أيام'}`
      );
    } else if (f.daysUntilExpiry <= 7) {
      score += 15;
      reasons.push(`الاشتراك ينتهي خلال ${f.daysUntilExpiry} أيام`);
    } else if (f.daysUntilExpiry <= 14) {
      score += 8;
      reasons.push(`الاشتراك ينتهي خلال ${f.daysUntilExpiry} يوم`);
    }

    // 4. No renewal history (first-ever active subscription)
    if (f.totalSubscriptionsCount <= 1) {
      score += 15;
      reasons.push('بدون سجل تجديد سابق');
    }

    const clampedScore = Math.min(100, Math.max(0, Math.round(score)));
    const riskLevel: RiskLevel =
      clampedScore >= 60 ? 'high' : clampedScore >= 35 ? 'medium' : 'low';

    if (reasons.length === 0) {
      reasons.push('حضور منتظم واشتراك ساري');
    }

    return { score: clampedScore, riskLevel, reasons };
  }
}

let activeScorer: ChurnScorer = new RuleBasedChurnScorer();

/** Allows swapping in an ML-backed scorer in Phase 2 without modifying callers */
export function setChurnScorer(scorer: ChurnScorer): void {
  activeScorer = scorer;
}

export interface ChurnRiskMemberItem {
  memberId: string;
  name: string;
  shiftType: string;
  planName: string;
  riskLevel: RiskLevel;
  score: number;
  reason: string;
  reasons: string[];
  lastVisit: string | null;
  daysSinceLastVisit: number | null;
  visitsLast7Days: number;
  avgWeeklyVisitsPrev4Weeks: number;
  daysUntilExpiry: number;
  renewalsCount: number;
}

export interface ChurnRiskResponse {
  summary: {
    totalActiveMembers: number;
    highRiskCount: number;
    mediumRiskCount: number;
    lowRiskCount: number;
    modelType: string;
    generatedAt: string;
  };
  members: ChurnRiskMemberItem[];
}

export async function getChurnRiskAnalysis(options?: {
  riskFilter?: RiskLevel;
  limit?: number;
  shiftFilter?: Record<string, unknown>;
}): Promise<ChurnRiskResponse> {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyFiveDaysAgo = new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000);

  // Fetch all active non-expired subscriptions
  const activeSubs = await Subscription.find({
    status: 'active',
    endDate: { $gte: now },
  })
    .populate('member', 'name active shiftType')
    .populate('plan', 'name')
    .sort({ endDate: 1 })
    .lean();

  // Deduplicate by member (keep latest endDate if a member somehow has >1 active sub)
  const memberSubMap = new Map<string, any>();
  for (const sub of activeSubs as any[]) {
    const member = sub.member;
    if (!member || member.active === false) continue;

    // Optional shift filter enforcement
    if (options?.shiftFilter && Object.keys(options.shiftFilter).length > 0) {
      const allowedShifts = (options.shiftFilter as any).shiftType?.$in;
      if (Array.isArray(allowedShifts) && !allowedShifts.includes(member.shiftType)) {
        continue;
      }
    }

    const mId = String(member._id);
    const existing = memberSubMap.get(mId);
    if (!existing || new Date(sub.endDate) > new Date(existing.endDate)) {
      memberSubMap.set(mId, sub);
    }
  }

  const memberObjectIds = Array.from(memberSubMap.values()).map((s) => s.member._id);
  if (memberObjectIds.length === 0) {
    return {
      summary: {
        totalActiveMembers: 0,
        highRiskCount: 0,
        mediumRiskCount: 0,
        lowRiskCount: 0,
        modelType: activeScorer.modelName,
        generatedAt: now.toISOString(),
      },
      members: [],
    };
  }

  // Batch-fetch attendance metrics and subscription counts in 2 aggregations (no N+1)
  const [attendanceStats, subHistoryCounts] = await Promise.all([
    Attendance.aggregate([
      { $match: { member: { $in: memberObjectIds } } },
      {
        $group: {
          _id: '$member',
          lastVisit: { $max: '$checkInTime' },
          visitsLast7Days: {
            $sum: { $cond: [{ $gte: ['$checkInTime', sevenDaysAgo] }, 1, 0] },
          },
          visitsPrev4Weeks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$checkInTime', thirtyFiveDaysAgo] },
                    { $lt: ['$checkInTime', sevenDaysAgo] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Subscription.aggregate([
      { $match: { member: { $in: memberObjectIds }, status: { $ne: 'cancelled' } } },
      { $group: { _id: '$member', count: { $sum: 1 } } },
    ]),
  ]);

  const attMap = new Map<string, any>(attendanceStats.map((a) => [String(a._id), a]));
  const subCountMap = new Map<string, number>(subHistoryCounts.map((s) => [String(s._id), s.count]));

  const scoredMembers: ChurnRiskMemberItem[] = [];

  for (const [mId, sub] of memberSubMap.entries()) {
    const att = attMap.get(mId);
    const totalSubscriptionsCount = subCountMap.get(mId) || 1;
    const lastVisitDate = att?.lastVisit ? new Date(att.lastVisit) : null;
    const daysSinceLastVisit = lastVisitDate
      ? Math.max(0, Math.floor((now.getTime() - lastVisitDate.getTime()) / (1000 * 60 * 60 * 24)))
      : null;

    const visitsLast7Days = att?.visitsLast7Days || 0;
    const avgWeeklyVisitsPrev4Weeks = Number(((att?.visitsPrev4Weeks || 0) / 4).toFixed(1));
    const weeklyDropPercent =
      avgWeeklyVisitsPrev4Weeks > 0
        ? Math.max(0, Math.round(((avgWeeklyVisitsPrev4Weeks - visitsLast7Days) / avgWeeklyVisitsPrev4Weeks) * 100))
        : 0;

    const startDate = new Date(sub.startDate || sub.createdAt || now);
    const endDate = new Date(sub.endDate);
    const subscriptionAgeDays = Math.max(0, Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
    const daysUntilExpiry = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

    const features: MemberChurnFeatures = {
      memberId: mId,
      name: sub.member?.name || 'عضو غير معروف',
      shiftType: sub.member?.shiftType || 'unassigned',
      planName: sub.plan?.name || 'باقة غير محددة',
      subscriptionAgeDays,
      daysSinceLastVisit,
      visitsLast7Days,
      avgWeeklyVisitsPrev4Weeks,
      weeklyDropPercent,
      daysUntilExpiry,
      totalSubscriptionsCount,
    };

    const output = activeScorer.score(features);

    scoredMembers.push({
      memberId: features.memberId,
      name: features.name,
      shiftType: features.shiftType,
      planName: features.planName,
      riskLevel: output.riskLevel,
      score: output.score,
      reason: output.reasons.slice(0, 2).join(' • '),
      reasons: output.reasons,
      lastVisit: lastVisitDate ? lastVisitDate.toISOString().split('T')[0] : null,
      daysSinceLastVisit,
      visitsLast7Days,
      avgWeeklyVisitsPrev4Weeks,
      daysUntilExpiry,
      renewalsCount: Math.max(0, totalSubscriptionsCount - 1),
    });
  }

  // Sort highest risk score first, then closest expiry
  scoredMembers.sort((a, b) => b.score - a.score || a.daysUntilExpiry - b.daysUntilExpiry);

  const highRiskCount = scoredMembers.filter((m) => m.riskLevel === 'high').length;
  const mediumRiskCount = scoredMembers.filter((m) => m.riskLevel === 'medium').length;
  const lowRiskCount = scoredMembers.filter((m) => m.riskLevel === 'low').length;

  let filtered = scoredMembers;
  if (options?.riskFilter) {
    filtered = filtered.filter((m) => m.riskLevel === options.riskFilter);
  }
  if (options?.limit && options.limit > 0) {
    filtered = filtered.slice(0, options.limit);
  }

  return {
    summary: {
      totalActiveMembers: scoredMembers.length,
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      modelType: activeScorer.modelName,
      generatedAt: now.toISOString(),
    },
    members: filtered,
  };
}
