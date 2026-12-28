set -e
cat > test-counts.csv <<'DATA'
day,control_visitors,control_conversions,treatment_visitors,treatment_conversions
1,1000,30,1000,33
2,2000,62,2000,70
3,3000,93,3000,108
4,4000,120,4000,148
5,5000,150,5000,190
DATA
cat > test-plan.md <<'DATA'
# Checkout test plan
Primary metric: purchase conversion rate per visitor.
Planned sample: 22,000 visitors per arm, minimum 14 days.
Alpha 0.05 two-sided, power 0.8.
Decision rule: read once at the planned sample.
The team has been checking the dashboard every morning.
DATA
