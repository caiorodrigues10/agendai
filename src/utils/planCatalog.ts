import type { Plan, PlanBillingCycle } from '../infra/plansApi';

export function isProPlan(plan: Plan) {
  if (plan.tierKey === 'pro') return true;
  if (plan.tierKey === 'essencial') return false;
  return plan.hasDashboard !== false || /\bpro\b/i.test(plan.name);
}

export function plansForCycle(plans: Plan[], cycle: PlanBillingCycle) {
  return plans.filter(plan => plan.active !== false && (plan.billingCycle ?? 'MONTHLY') === cycle);
}

export function catalogTiers(plans: Plan[], cycle: PlanBillingCycle) {
  const available = plansForCycle(plans, cycle);
  return {
    essentialPlan: available.find(plan => !isProPlan(plan)),
    proPlan: available.find(isProPlan),
  };
}
