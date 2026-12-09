export interface SampleDatasetMeta {
  id: string;
  title: string;
  fileName: string;
  domain: string;
  description: string;
  rowCountHint: string;
  generateCsv: () => string;
}

// Deterministic pseudo-random generator so sample datasets are reproducible
function createRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function generateSaasChurnCsv(): string {
  const rng = createRng(4201);
  const plans = ['Starter', 'Growth', 'Scale', 'Enterprise'];
  const industries = ['FinTech', 'HealthTech', 'Logistics', 'Retail', 'EdTech', 'Media'];
  const contracts = ['Monthly', 'Annual'];
  const rows = [
    'Customer_ID,Signup_Date,Plan_Tier,Industry,Company_Size,Monthly_Recurring_Revenue,Active_Seats,Seat_Utilization_Pct,Weekly_Logins,Support_Tickets_90d,Avg_Resolution_Hours,NPS_Score,Contract_Type,Auto_Renew,Churned',
  ];

  for (let i = 1; i <= 180; i++) {
    const id = `CUST-${String(1000 + i)}`;
    const monthOffset = Math.floor(rng() * 24);
    const year = 2024 + Math.floor(monthOffset / 12);
    const month = (monthOffset % 12) + 1;
    const day = Math.floor(rng() * 28) + 1;
    const signupDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    const planIdx = rng() < 0.35 ? 0 : rng() < 0.7 ? 1 : rng() < 0.9 ? 2 : 3;
    const plan = plans[planIdx];
    const industry = industries[Math.floor(rng() * industries.length)];
    const companySize = Math.round((planIdx + 1) * 18 + rng() * 140);
    const baseMrr = [79, 299, 899, 2400][planIdx];
    const mrr = Math.round(baseMrr * (0.85 + rng() * 0.45));
    const seats = Math.max(2, Math.round((planIdx + 1) * 6 + rng() * 15));
    const utilization = Math.min(100, Math.max(12, Math.round(35 + rng() * 62)));
    const weeklyLogins = Math.round(utilization * 0.45 + rng() * 14);
    const tickets = rng() < 0.12 ? Math.round(8 + rng() * 14) : Math.floor(rng() * 5);
    const resHours = rng() < 0.14 ? '' : (2 + tickets * 1.4 + rng() * 8).toFixed(1);
    const nps = rng() < 0.24 ? '' : String(Math.min(10, Math.max(1, Math.round(8 - tickets * 0.45 + (rng() - 0.4) * 4))));
    const contract = planIdx >= 2 && rng() < 0.75 ? contracts[1] : contracts[rng() < 0.55 ? 0 : 1];
    const autoRenew = contract === 'Annual' ? (rng() < 0.85 ? 'Yes' : 'No') : rng() < 0.68 ? 'Yes' : 'No';

    // Realistic churn risk signal
    let churnScore = 0.12;
    if (utilization < 45) churnScore += 0.28;
    if (tickets >= 6) churnScore += 0.3;
    if (contract === 'Monthly') churnScore += 0.14;
    if (autoRenew === 'No') churnScore += 0.22;
    const churned = rng() < Math.min(0.92, churnScore) ? 'Yes' : 'No';

    rows.push(
      `${id},${signupDate},${plan},${industry},${companySize},${mrr},${seats},${utilization},${weeklyLogins},${tickets},${resHours},${nps},${contract},${autoRenew},${churned}`
    );
  }
  return rows.join('\n');
}

function generateEcommerceOrdersCsv(): string {
  const rng = createRng(8812);
  const regions = ['North America', 'Europe', 'Asia Pacific', 'Latin America'];
  const channels = ['Direct Web', 'Mobile App', 'Marketplace', 'Affiliate'];
  const categories = ['Electronics', 'Apparel', 'Home Office', 'Fitness', 'Accessories'];
  const segments = ['Consumer', 'SMB', 'Corporate'];

  const rows = [
    'Order_ID,Order_Date,Region,Sales_Channel,Product_Category,Customer_Segment,Unit_Price,Quantity,Discount_Pct,Shipping_Cost,Delivery_Days,Returned,Order_Revenue',
  ];

  for (let i = 1; i <= 200; i++) {
    const id = `ORD-${String(50000 + i)}`;
    const dayOfYear = Math.floor(rng() * 360);
    const dt = new Date(2025, 0, 1 + dayOfYear);
    const orderDate = dt.toISOString().split('T')[0];

    const region = regions[Math.floor(rng() * regions.length)];
    const channel = channels[Math.floor(rng() * channels.length)];
    const category = categories[Math.floor(rng() * categories.length)];
    const segment = segments[rng() < 0.6 ? 0 : rng() < 0.85 ? 1 : 2];

    const priceBase =
      category === 'Electronics' ? 220 : category === 'Home Office' ? 160 : category === 'Fitness' ? 95 : 48;
    const unitPrice = Number((priceBase * (0.65 + rng() * 1.1)).toFixed(2));
    const quantity = segment === 'Corporate' ? Math.floor(2 + rng() * 12) : Math.floor(1 + rng() * 4);
    const discountPct = rng() < 0.08 ? '' : String(rng() < 0.45 ? 0 : [5, 10, 15, 20, 30][Math.floor(rng() * 5)]);
    const discVal = discountPct === '' ? 0 : Number(discountPct) / 100;
    const shippingCost = Number((6.5 + (region === 'Latin America' ? 14 : 4) + rng() * 12).toFixed(2));
    const deliveryDays = rng() < 0.06 ? '' : String(Math.max(1, Math.round(2 + (region === 'Asia Pacific' ? 3 : 1) + rng() * 6)));

    const returnProb = (category === 'Apparel' ? 0.24 : 0.09) + (Number(deliveryDays || 4) > 7 ? 0.14 : 0);
    const returned = rng() < returnProb ? '1' : '0';
    const revenue = Number((unitPrice * quantity * (1 - discVal) + shippingCost).toFixed(2));

    rows.push(
      `${id},${orderDate},${region},${channel},${category},${segment},${unitPrice},${quantity},${discountPct},${shippingCost},${deliveryDays},${returned},${revenue}`
    );
  }
  return rows.join('\n');
}

function generateCreditRiskCsv(): string {
  const rng = createRng(9931);
  const homes = ['Rent', 'Mortgage', 'Own'];
  const purposes = ['Debt Consolidation', 'Home Improvement', 'Small Business', 'Auto', 'Education'];

  const rows = [
    'Application_ID,Age,Annual_Income,Employment_Years,Home_Ownership,Loan_Purpose,Loan_Amount,Interest_Rate,Debt_To_Income_Ratio,Credit_Score,Open_Credit_Lines,Delinquencies_2Yrs,Default_Status',
  ];

  for (let i = 1; i <= 160; i++) {
    const id = `LN-${String(7000 + i)}`;
    const age = Math.floor(21 + rng() * 44);
    // Skewed income with occasional high-earner outliers
    const income =
      rng() < 0.05
        ? Math.round(220000 + rng() * 180000)
        : Math.round(32000 + Math.pow(rng(), 1.4) * 115000);
    const empYears = rng() < 0.12 ? '' : (rng() * Math.min(25, age - 19)).toFixed(1);
    const home = homes[rng() < 0.45 ? 0 : rng() < 0.85 ? 1 : 2];
    const purpose = purposes[Math.floor(rng() * purposes.length)];
    const loanAmount = Math.round(3000 + rng() * 38000);
    const creditScore = Math.min(840, Math.max(520, Math.round(675 + (rng() - 0.45) * 180)));
    const interestRate = Number((5.5 + (850 - creditScore) * 0.045 + rng() * 2.2).toFixed(2));
    const dti = Number((8 + rng() * 32).toFixed(1));
    const openLines = Math.floor(2 + rng() * 14);
    const delinquencies = creditScore < 640 && rng() < 0.45 ? Math.floor(1 + rng() * 3) : rng() < 0.1 ? 1 : 0;

    let defaultProb = 0.06;
    if (creditScore < 620) defaultProb += 0.34;
    if (dti > 30) defaultProb += 0.2;
    if (delinquencies > 0) defaultProb += 0.25;
    if (loanAmount > income * 0.45) defaultProb += 0.18;
    const defaulted = rng() < Math.min(0.9, defaultProb) ? 'Default' : 'Paid';

    rows.push(
      `${id},${age},${income},${empYears},${home},${purpose},${loanAmount},${interestRate},${dti},${creditScore},${openLines},${delinquencies},${defaulted}`
    );
  }
  return rows.join('\n');
}

export const SAMPLE_DATASETS: SampleDatasetMeta[] = [
  {
    id: 'saas-churn',
    title: 'SaaS Customer Churn',
    fileName: 'saas_customer_churn.csv',
    domain: 'B2B Subscription Analytics',
    description: '180 customer accounts with MRR, seat utilization, support tickets, NPS, and churn outcomes.',
    rowCountHint: '180 rows · 15 cols',
    generateCsv: generateSaasChurnCsv,
  },
  {
    id: 'ecommerce-orders',
    title: 'E-Commerce Orders & Returns',
    fileName: 'retail_ecommerce_orders.csv',
    domain: 'Retail & Supply Chain',
    description: '200 multi-region orders covering pricing, discounts, shipping delays, returns, and revenue.',
    rowCountHint: '200 rows · 13 cols',
    generateCsv: generateEcommerceOrdersCsv,
  },
  {
    id: 'credit-risk',
    title: 'Credit Underwriting Risk',
    fileName: 'credit_loan_applications.csv',
    domain: 'Consumer Lending & FinTech',
    description: '160 loan applications with skewed income, credit scores, DTI ratios, and default status.',
    rowCountHint: '160 rows · 13 cols',
    generateCsv: generateCreditRiskCsv,
  },
];
