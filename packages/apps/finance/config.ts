import { Landmark } from "lucide-react";
import type { AppConfig } from "xanos";
import { getDhakaDayRange, getDhakaMonthRange } from "@/workspace-ai/dateContext";
import { FinanceDocs } from "./docs";
import { financeDrawers } from "./drawers";
import { financePermission } from "./permission";
import {
  FinanceAccountModel,
  FinanceCategoryModel,
  FinanceTransactionModel,
} from "./db";
import { financeWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "finance",
  name: "Finance",
  description:
    "Track expenses, other income, cash/bank/MFS accounts, transfers, and Profit & Loss reports.",
  icon: Landmark,
  color: "#10b981",
  category: "finance",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "travel_hospitality",
    "professional_services",
    "education_training",
    "manufacturing_production",
    "construction_real_estate",
    "transportation_logistics",
    "agriculture_farming",
    "other",
  ],
  order: 80,
  appdocs: FinanceDocs,
  onUninstall: {
    message:
      "Uninstalling Finance will permanently delete all accounts, categories, and financial transactions.",
    callback() {},
  },
  permissions: financePermission,
  widgets: financeWidgets,
  drawers: financeDrawers,
  ai: {
    models: {
      FinanceAccountModel,
      FinanceCategoryModel,
      FinanceTransactionModel,
    },
    navigate: [
      { name: "finance_overview", url: "/finance", description: "Finance overview dashboard" },
      { name: "finance_accounts", url: "/finance/accounts", description: "Cash, bank, and MFS accounts" },
      { name: "finance_categories", url: "/finance/categories", description: "Income and expense categories" },
      { name: "finance_transactions", url: "/finance/transactions", description: "All income, expense, and transfer transactions" },
      { name: "finance_reports", url: "/finance/reports", description: "Profit & Loss and financial reports" },
    ],
    actions: [
      { name: "record_transaction", description: "Open the Record Transaction drawer (income, expense, or transfer).", drawer: "finance:transaction" },
      { name: "create_account", description: "Open the Add Account drawer (cash, bank, or MFS).", drawer: "finance:account" },
      { name: "create_finance_category", description: "Open the Add Finance Category drawer.", drawer: "finance:category" },
    ],
    system: [
      {
        title: "Financial Reporting",
        scope: "workspace",
        prompt: `
- Prefer \`finance.summary\` for account balances, today/monthly income, expense, and net profit questions.
- Never guess or invent financial figures — always report exact numbers returned by the tool.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "finance.summary",
        description:
          "Get exact organization-wide financial summary in one call: total balance across active accounts, today's income/expense, this month's income/expense/net profit, and all-time totals.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const orgWhere = { organization: ctx.orgId };
          const today = getDhakaDayRange(0);
          const month = getDhakaMonthRange();

          const [
            totalBalance,
            accountsCount,
            todayIncome,
            todayExpense,
            monthIncome,
            monthExpense,
            allIncome,
            allExpense,
          ] = await Promise.all([
            FinanceAccountModel.sum("currentBalance", { ...orgWhere, status: "active" }),
            FinanceAccountModel.count({ ...orgWhere, status: "active" }),
            FinanceTransactionModel.sum("amount", { ...orgWhere, type: "income", occurredAt: { between: [today.start, today.end] } }),
            FinanceTransactionModel.sum("amount", { ...orgWhere, type: "expense", occurredAt: { between: [today.start, today.end] } }),
            FinanceTransactionModel.sum("amount", { ...orgWhere, type: "income", occurredAt: { between: [month.start, month.end] } }),
            FinanceTransactionModel.sum("amount", { ...orgWhere, type: "expense", occurredAt: { between: [month.start, month.end] } }),
            FinanceTransactionModel.sum("amount", { ...orgWhere, type: "income" }),
            FinanceTransactionModel.sum("amount", { ...orgWhere, type: "expense" }),
          ]);

          const data = {
            accountsCount: Number(accountsCount ?? 0),
            totalBalance: Number(totalBalance ?? 0),
            today: {
              income: Number(todayIncome ?? 0),
              expense: Number(todayExpense ?? 0),
              net: Number(todayIncome ?? 0) - Number(todayExpense ?? 0),
            },
            thisMonth: {
              income: Number(monthIncome ?? 0),
              expense: Number(monthExpense ?? 0),
              net: Number(monthIncome ?? 0) - Number(monthExpense ?? 0),
            },
            allTime: {
              income: Number(allIncome ?? 0),
              expense: Number(allExpense ?? 0),
              net: Number(allIncome ?? 0) - Number(allExpense ?? 0),
            },
          };

          return {
            ok: true,
            message: `Balance: ${data.totalBalance}. This month: income ${data.thisMonth.income}, expense ${data.thisMonth.expense}, net ${data.thisMonth.net}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
