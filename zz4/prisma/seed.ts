import { PrismaClient, RequestCategory, Role, TemplateVersionStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const defaultPassword = "Password123!";

type SeedUser = {
  email: string;
  name: string;
  role: Role;
  managerEmail?: string;
};

const users: SeedUser[] = [
  { email: "alice.employee@corp.local", name: "Alice Employee", role: Role.EMPLOYEE, managerEmail: "mary.manager@corp.local" },
  { email: "mary.manager@corp.local", name: "Mary Manager", role: Role.MANAGER },
  { email: "sam.security@corp.local", name: "Sam Security", role: Role.SECURITY },
  { email: "paula.procurement@corp.local", name: "Paula Procurement", role: Role.PROCUREMENT },
  { email: "harper.hr@corp.local", name: "Harper HR", role: Role.HR },
  { email: "cameron.compliance@corp.local", name: "Cameron Compliance", role: Role.COMPLIANCE },
  { email: "ivan.it@corp.local", name: "Ivan IT", role: Role.IT },
  { email: "admin.platform@corp.local", name: "Avery Admin", role: Role.ADMIN },
];

const templates = [
  {
    key: "access-standard",
    name: "Access Request",
    category: RequestCategory.ACCESS,
    description: "Request access to a system, shared resource, or privileged capability.",
    formDefinition: {
      fields: [
        { key: "systemName", label: "System name", type: "SHORT_TEXT", required: true },
        { key: "accessLevel", label: "Access level", type: "SELECT", required: true, options: ["Read", "Write", "Admin"] },
        { key: "requiresPrivilegedAccess", label: "Privileged access", type: "BOOLEAN", required: true },
        { key: "justification", label: "Justification", type: "LONG_TEXT", required: true, minLength: 20 },
      ],
    },
    workflowDefinition: {
      stages: [
        { name: "Manager approval", actorKind: "MANAGER" },
        {
          name: "Security review",
          actorKind: "ROLE",
          role: "SECURITY",
          conditions: [{ field: "requiresPrivilegedAccess", operator: "eq", value: true }],
        },
      ],
    },
  },
  {
    key: "purchase-standard",
    name: "Purchase Request",
    category: RequestCategory.PURCHASE,
    description: "Request approval for software, services, or hardware spend.",
    formDefinition: {
      fields: [
        { key: "vendorName", label: "Vendor", type: "SHORT_TEXT", required: true },
        { key: "amount", label: "Amount (USD)", type: "CURRENCY", required: true, min: 1 },
        { key: "businessJustification", label: "Business justification", type: "LONG_TEXT", required: true, minLength: 30 },
        { key: "contractTermMonths", label: "Contract term (months)", type: "NUMBER", required: true, min: 1 },
      ],
    },
    workflowDefinition: {
      stages: [
        { name: "Manager approval", actorKind: "MANAGER" },
        {
          name: "Procurement review",
          actorKind: "ROLE",
          role: "PROCUREMENT",
          conditions: [{ field: "amount", operator: "gte", value: 1000 }],
        },
        {
          name: "Compliance review",
          actorKind: "ROLE",
          role: "COMPLIANCE",
          conditions: [{ field: "amount", operator: "gte", value: 10000 }],
        },
      ],
    },
  },
  {
    key: "onboarding-standard",
    name: "Onboarding Request",
    category: RequestCategory.ONBOARDING,
    description: "Kick off access, equipment, and HR setup for a new hire.",
    formDefinition: {
      fields: [
        { key: "newHireName", label: "New hire name", type: "SHORT_TEXT", required: true },
        { key: "startDate", label: "Start date", type: "DATE", required: true },
        { key: "department", label: "Department", type: "SHORT_TEXT", required: true },
        { key: "equipmentPackage", label: "Equipment package", type: "SELECT", required: true, options: ["Standard", "Developer", "Executive"] },
      ],
    },
    workflowDefinition: {
      stages: [
        { name: "Manager confirmation", actorKind: "MANAGER" },
        { name: "HR review", actorKind: "ROLE", role: "HR" },
        { name: "IT provisioning", actorKind: "ROLE", role: "IT" },
      ],
    },
  },
  {
    key: "policy-exception-standard",
    name: "Policy Exception",
    category: RequestCategory.POLICY_EXCEPTION,
    description: "Request a documented exception to an internal policy with compensating controls.",
    formDefinition: {
      fields: [
        { key: "policyName", label: "Policy name", type: "SHORT_TEXT", required: true },
        { key: "sensitivity", label: "Sensitivity", type: "SELECT", required: true, options: ["LOW", "HIGH"] },
        { key: "exceptionReason", label: "Reason", type: "LONG_TEXT", required: true, minLength: 30 },
        { key: "durationDays", label: "Duration (days)", type: "NUMBER", required: true, min: 1 },
        { key: "compensatingControl", label: "Compensating control", type: "LONG_TEXT", required: true, minLength: 20 },
      ],
    },
    workflowDefinition: {
      stages: [
        { name: "Manager approval", actorKind: "MANAGER" },
        { name: "Compliance review", actorKind: "ROLE", role: "COMPLIANCE" },
        {
          name: "Security review",
          actorKind: "ROLE",
          role: "SECURITY",
          conditions: [{ field: "sensitivity", operator: "eq", value: "HIGH" }],
        },
      ],
    },
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  await prisma.notificationJob.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.approvalDecision.deleteMany();
  await prisma.requestStage.deleteMany();
  await prisma.request.deleteMany();
  await prisma.templateVersion.deleteMany();
  await prisma.requestTemplate.deleteMany();
  await prisma.user.deleteMany();

  const createdUsers = new Map<string, string>();

  for (const user of users) {
    const created = await prisma.user.create({
      data: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash,
      },
    });

    createdUsers.set(user.email, created.id);
  }

  for (const user of users) {
    if (!user.managerEmail) {
      continue;
    }

    await prisma.user.update({
      where: { email: user.email },
      data: { managerId: createdUsers.get(user.managerEmail) },
    });
  }

  const adminId = createdUsers.get("admin.platform@corp.local");

  if (!adminId) {
    throw new Error("Admin seed user was not created.");
  }

  for (const template of templates) {
    const createdTemplate = await prisma.requestTemplate.create({
      data: {
        key: template.key,
        name: template.name,
        category: template.category,
        description: template.description,
        createdById: adminId,
      },
    });

    await prisma.templateVersion.create({
      data: {
        templateId: createdTemplate.id,
        versionNumber: 1,
        status: TemplateVersionStatus.PUBLISHED,
        formDefinition: template.formDefinition,
        workflowDefinition: template.workflowDefinition,
        publishedAt: new Date(),
        createdById: adminId,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
