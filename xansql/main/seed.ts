import db, {
  BranchModel,
  NotificationModel,
  OrganizationAppModel,
  OrganizationModel,
  UserModel,
  UserOrganizationModel,
  UserProfileModel,
  WalletModel,
  WalletTransactionModel,
} from "./index";
import {
  DEFAULT_BUSINESS_TYPE,
  getRequiredAppIdsForBusinessType,
} from "../../packages/xanos/src/config/businessApps";

async function ensureUser({
  name,
  email,
  password,
  type,
  permissions,
  initialBalance,
}: {
  name: string;
  email: string;
  password: string;
  type: "admin" | "user";
  permissions: string[];
  initialBalance: number;
}) {
  let user = await UserModel.findOne({ where: { email } });
  if (!user) {
    const [created] = await UserModel.create({
      data: {
        name,
        email,
        password,
        type,
        permissions,
        status: "active",
        emailVerifiedAt: new Date(),
      },
    });
    user = created!;
  } else {
    await UserModel.update({
      where: { id: user.id },
      data: {
        name,
        password,
        type,
        permissions,
        status: "active",
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      },
    });
  }

  const existingProfile = await UserProfileModel.findOne({
    where: { user: user.id },
  });
  if (!existingProfile) {
    const [firstName, ...rest] = name.split(/\s+/);
    await UserProfileModel.create({
      data: {
        user: user.id,
        firstName: firstName ?? name,
        lastName: rest.join(" ") || null,
        designation: type === "admin" ? "Platform Administrator" : "Business Owner",
      },
    });
  }

  let wallet = await WalletModel.findOne({ where: { user: user.id } });
  if (!wallet) {
    const [createdWallet] = await WalletModel.create({
      data: {
        user: user.id,
        balance: initialBalance,
        currency: "USD",
        totalRecharged: initialBalance,
        status: "active",
      },
    });
    wallet = createdWallet!;

    await WalletTransactionModel.create({
      data: {
        wallet: wallet.id,
        user: user.id,
        type: "bonus",
        amount: initialBalance,
        balanceAfter: initialBalance,
        currency: "USD",
        status: "completed",
        description: "Demo starter wallet credit",
      },
    });
  }

  return user;
}

async function seed() {
  const demoPassword = "asdasdasd";

  const admin = await ensureUser({
    name: "Naxrul Admin",
    email: "devnaxrul@gmail.com",
    password: demoPassword,
    type: "admin",
    permissions: ["*"],
    initialBalance: 100,
  });

  const user = await ensureUser({
    name: "Najrul Islam",
    email: "najrul787@gmail.com",
    password: demoPassword,
    type: "user",
    permissions: [],
    initialBalance: 25,
  });

  // Ensure demo user has a starter organization & branch
  let org = await OrganizationModel.findOne({
    where: { oid: "demostore0000001" },
  });

  if (!org) {
    const [createdOrg] = await OrganizationModel.create({
      data: {
        oid: "demostore0000001",
        name: "Xanifly Demo Store",
        businessType: DEFAULT_BUSINESS_TYPE,
        email: "store@xanifly.local",
        currency: "USD",
        timezone: "Asia/Dhaka",
        owner: user.id,
        status: "active",
      },
    });
    org = createdOrg!;

    const [mainBranch] = await BranchModel.create({
      data: {
        organization: org.id,
        bid: "mainbranch000001",
        name: "Main Branch",
        state: "Dhaka",
        country: "Bangladesh",
        timezone: "Asia/Dhaka",
        isMain: true,
        status: "active",
      },
    });

    await UserOrganizationModel.create({
      data: {
        user: user.id,
        organization: org.id,
        branch: mainBranch!.id,
        permissions: ["*"],
        isDefault: true,
        status: "active",
      },
    });

    const requiredApps = getRequiredAppIdsForBusinessType(DEFAULT_BUSINESS_TYPE);
    for (const appId of requiredApps) {
      await OrganizationAppModel.create({
        data: {
          organization: org.id,
          app: appId,
          installedBy: user.id,
        },
      });
    }

    await NotificationModel.create({
      data: {
        user: user.id,
        organization: org.id,
        branch: mainBranch!.id,
        type: "system.welcome",
        channel: "in_app",
        title: "Welcome to Xanifly",
        message:
          "Your demo organization Xanifly Demo Store and Main Branch are ready.",
        actionUrl: "/products",
      },
    });
  }

  const adminNotif = await NotificationModel.findOne({
    where: { user: admin.id },
  });
  if (!adminNotif) {
    await NotificationModel.create({
      data: {
        user: admin.id,
        type: "admin.welcome",
        channel: "in_app",
        title: "Admin Console Ready",
        message: "You are signed in as root admin with full (*) permissions.",
        actionUrl: "/settings",
      },
    });
  }

  console.log("Seeded demo accounts:");
  console.log(`- User:  najrul787@gmail.com (id=${user.id}, org=${org.name})`);
  console.log(`- Admin: devnaxrul@gmail.com (id=${admin.id})`);

  await db.close();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await db.close();
  process.exit(1);
});
