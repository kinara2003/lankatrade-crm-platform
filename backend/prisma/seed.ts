/**
 * =============================================================================
 * SIMULATED PORTFOLIO DATA — NOT REAL CUSTOMER OR COMMERCIAL DATA
 * =============================================================================
 * LankaTrade Solutions — AI-Assisted CRM & Business Operations Platform
 * Seed script for local PostgreSQL development & verification.
 *
 * Seeded Volumes:
 * - 5 Users (1 ADMIN, 1 SALES_MANAGER, 2 active SALES_REPRESENTATIVE, 1 inactive user)
 * - 12 Wholesale Products (Electronics, Office Equipment, Business Supplies in LKR)
 * - 16 Sri Lankan B2B Companies (Colombo, Kandy, Kurunegala, Galle, etc.)
 * - 28 Contacts across those companies
 * - 44 Leads across all statuses (NEW, CONTACTED, QUALIFIED, UNQUALIFIED, CONVERTED) & sources
 * - 24 Opportunities across all stages (PROSPECTING, PROPOSAL_SENT, NEGOTIATION, WON, LOST)
 * - 34 Tasks (including past-due open tasks for overdue indicators & completedAt timestamps)
 * - 56 Activity timeline entries + 18 AuditLog entries + 6 AI Drafts
 * =============================================================================
 */

import 'dotenv/config';
import bcrypt from 'bcrypt';
import {
  ActivityType,
  AiDraftStatus,
  AiEngineSource,
  AiTemplateType,
  LeadStatus,
  OpportunityStage,
  PrismaClient,
  ProductCategory,
  Role,
  TaskPriority,
  TaskStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

async function main() {
  console.log('------------------------------------------------------------------');
  console.log('Seeding LankaTrade CRM (SIMULATED PORTFOLIO DATA — Sri Lanka B2B)');
  console.log('------------------------------------------------------------------');

  // Clear existing data in strict foreign-key dependency order
  await prisma.auditLog.deleteMany();
  await prisma.aiDraft.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.task.deleteMany();
  await prisma.opportunity.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();

  // 1. Seed Users (bcrypt cost factor 10)
  const demoPasswordPlain = 'LankaTrade@2026';
  const passwordHash = await bcrypt.hash(demoPasswordPlain, 10);

  const admin = await prisma.user.create({
    data: {
      name: 'Kasun Perera',
      email: 'kasun.admin@lankatrade.lk',
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
      lastLoginAt: daysAgo(1),
    },
  });

  const manager = await prisma.user.create({
    data: {
      name: 'Dilani Jayawardena',
      email: 'dilani.manager@lankatrade.lk',
      passwordHash,
      role: Role.SALES_MANAGER,
      isActive: true,
      lastLoginAt: daysAgo(0),
    },
  });

  const repNalin = await prisma.user.create({
    data: {
      name: 'Nalin Fernando',
      email: 'nalin.rep@lankatrade.lk',
      passwordHash,
      role: Role.SALES_REPRESENTATIVE,
      isActive: true,
      lastLoginAt: daysAgo(0),
    },
  });

  const repAmaya = await prisma.user.create({
    data: {
      name: 'Amaya Silva',
      email: 'amaya.rep@lankatrade.lk',
      passwordHash,
      role: Role.SALES_REPRESENTATIVE,
      isActive: true,
      lastLoginAt: daysAgo(2),
    },
  });

  const inactiveUser = await prisma.user.create({
    data: {
      name: 'Ruwan Jayaweera',
      email: 'ruwan.inactive@lankatrade.lk',
      passwordHash,
      role: Role.SALES_REPRESENTATIVE,
      isActive: false,
      lastLoginAt: daysAgo(45),
    },
  });

  // 2. Seed Wholesale Products (LKR)
  const productSpecs: Array<{
    sku: string;
    name: string;
    category: ProductCategory;
    unitPrice: number;
    isActive?: boolean;
  }> = [
    { sku: 'LT-ELC-101', name: 'Enterprise 24-Port Gigabit Managed Switch', category: ProductCategory.ELECTRONICS, unitPrice: 88500 },
    { sku: 'LT-ELC-102', name: 'Commercial 2KVA Online UPS Backup Unit', category: ProductCategory.ELECTRONICS, unitPrice: 124000 },
    { sku: 'LT-ELC-103', name: 'Business 27-Inch IPS Docking Monitor', category: ProductCategory.ELECTRONICS, unitPrice: 96500 },
    { sku: 'LT-ELC-104', name: 'HD Boardroom Video Conferencing Bar', category: ProductCategory.ELECTRONICS, unitPrice: 215000 },
    { sku: 'LT-OFF-201', name: 'A3 Heavy-Duty Multifunction Laser Copier', category: ProductCategory.OFFICE_EQUIPMENT, unitPrice: 465000 },
    { sku: 'LT-OFF-202', name: 'Cross-Cut Departmental Paper Shredder', category: ProductCategory.OFFICE_EQUIPMENT, unitPrice: 54000 },
    { sku: 'LT-OFF-203', name: 'ThermalPOS Receipt Printer Bundle (10-Pack)', category: ProductCategory.OFFICE_EQUIPMENT, unitPrice: 285000 },
    { sku: 'LT-OFF-204', name: 'Biometric Attendance & Access Terminal', category: ProductCategory.OFFICE_EQUIPMENT, unitPrice: 68000 },
    { sku: 'LT-SUP-301', name: '80gsm A4 Copy Paper Carton (5 Reams x 20)', category: ProductCategory.BUSINESS_SUPPLIES, unitPrice: 165000 },
    { sku: 'LT-SUP-302', name: 'High-Yield Laser Toner Cartridge Bulk Box', category: ProductCategory.BUSINESS_SUPPLIES, unitPrice: 112000 },
    { sku: 'LT-SUP-303', name: 'Ergonomic Mesh Task Chairs (Lot of 10)', category: ProductCategory.BUSINESS_SUPPLIES, unitPrice: 340000 },
    { sku: 'LT-ELC-099', name: 'Legacy VGA Projector Gen-1 (Discontinued)', category: ProductCategory.ELECTRONICS, unitPrice: 79000, isActive: false },
  ];

  const products = [];
  for (const spec of productSpecs) {
    products.push(
      await prisma.product.create({
        data: {
          sku: spec.sku,
          name: spec.name,
          category: spec.category,
          unitPrice: spec.unitPrice,
          currency: 'LKR',
          isActive: spec.isActive ?? true,
        },
      })
    );
  }

  // 3. Seed 16 Sri Lankan B2B Companies
  const companySpecs = [
    { name: 'Ceylon Tech Printers (Pvt) Ltd', industry: 'Retail Reseller', registrationNo: 'PV-00214501', phone: '+94 11 245 8810', address: '42 Galle Road', city: 'Colombo 03', ownerId: repNalin.id, isActive: true },
    { name: 'Kandy Royal Stationers & Office Mart', industry: 'Office Supplies Retail', registrationNo: 'PV-00189320', phone: '+94 81 223 4490', address: '118 Peradeniya Road', city: 'Kandy', ownerId: repNalin.id, isActive: true },
    { name: 'Wayamba Electronics Distribution (Pvt) Ltd', industry: 'Electronics Wholesale', registrationNo: 'PV-00245112', phone: '+94 37 222 7105', address: '75 Colombo Road', city: 'Kurunegala', ownerId: repAmaya.id, isActive: true },
    { name: 'Galle Fort IT Solutions', industry: 'IT Integrator', registrationNo: 'PV-00198044', phone: '+94 91 224 6620', address: '19 Wakwella Road', city: 'Galle', ownerId: repAmaya.id, isActive: true },
    { name: 'Serendib Corporate Logistics PLC', industry: 'Logistics & Corporate', registrationNo: 'PQ-00045120', phone: '+94 11 269 3311', address: '210 Nawam Mawatha', city: 'Colombo 02', ownerId: repNalin.id, isActive: true },
    { name: 'Ruhuna Healthcare Diagnostics (Pvt) Ltd', industry: 'Healthcare Institution', registrationNo: 'PV-00231809', phone: '+94 41 222 9080', address: '88 Anagarika Dharmapala Mw', city: 'Matara', ownerId: repAmaya.id, isActive: true },
    { name: 'Kelani Apparel & Export House', industry: 'Apparel Manufacturing', registrationNo: 'PV-00174211', phone: '+94 11 291 5540', address: 'Lot 14 Biyagama EPZ', city: 'Gampaha', ownerId: repNalin.id, isActive: true },
    { name: 'Negombo Coastal Hospitality Group', industry: 'Hospitality', registrationNo: 'PV-00210990', phone: '+94 31 227 8120', address: '305 Poruthota Road', city: 'Negombo', ownerId: repAmaya.id, isActive: true },
    { name: 'Lanka Microfinance Services Ltd', industry: 'Financial Services', registrationNo: 'PB-00018234', phone: '+94 11 230 7788', address: '64 Ward Place', city: 'Colombo 07', ownerId: repNalin.id, isActive: true },
    { name: 'Sabaragamuwa Gem & Trading Co.', industry: 'Commercial Trading', registrationNo: 'PV-00165430', phone: '+94 45 222 3199', address: '12 Main Street', city: 'Ratnapura', ownerId: repAmaya.id, isActive: true },
    { name: 'Metro Engineering Consultants (Pvt) Ltd', industry: 'Engineering Services', registrationNo: 'PV-00208745', phone: '+94 11 286 4412', address: '91 Kotte Road', city: 'Nugegoda', ownerId: repNalin.id, isActive: true },
    { name: 'Central Highlands Tea Packers', industry: 'Agri-Export', registrationNo: 'PV-00152908', phone: '+94 81 238 9914', address: '28 Katugastota Road', city: 'Kandy', ownerId: repAmaya.id, isActive: true },
    { name: 'Orion Supermarket Chain (Pvt) Ltd', industry: 'Retail Chain', registrationNo: 'PV-00267810', phone: '+94 11 271 6050', address: '150 High Level Road', city: 'Maharagama', ownerId: repNalin.id, isActive: true },
    { name: 'Jaffna Peninsula Digital Hub', industry: 'Electronics Retail', registrationNo: 'PV-00279302', phone: '+94 21 222 4870', address: '49 Hospital Road', city: 'Jaffna', ownerId: repAmaya.id, isActive: true },
    { name: 'Thambapanni Higher Education Institute', industry: 'Education', registrationNo: 'GA-00091230', phone: '+94 11 258 9200', address: '17 Reid Avenue', city: 'Colombo 07', ownerId: manager.id, isActive: true },
    { name: 'Old Ceylon Office Supplies (Deactivated)', industry: 'Office Supplies Retail', registrationNo: 'PV-00110022', phone: '+94 11 243 1010', address: '9 York Street', city: 'Colombo 01', ownerId: repNalin.id, isActive: false },
  ];

  const companies = [];
  for (const c of companySpecs) {
    companies.push(await prisma.company.create({ data: c }));
  }

  // 4. Seed 28 Contacts across the 16 Companies
  const contactSpecs = [
    { companyIdx: 0, fullName: 'Ruwan Wijesinghe', jobTitle: 'Procurement Manager', email: 'ruwan@ceylontechprinters.lk', phone: '+94 77 312 4401', isPrimary: true },
    { companyIdx: 0, fullName: 'Tharini Senanayake', jobTitle: 'Accounts Executive', email: 'tharini@ceylontechprinters.lk', phone: '+94 77 312 4402', isPrimary: false },
    { companyIdx: 1, fullName: 'Mahesh Bandara', jobTitle: 'Managing Partner', email: 'mahesh@kandyroyal.lk', phone: '+94 71 445 8920', isPrimary: true },
    { companyIdx: 1, fullName: 'Nadeesha Kumari', jobTitle: 'Store Buyer', email: 'nadeesha@kandyroyal.lk', phone: '+94 71 445 8921', isPrimary: false },
    { companyIdx: 2, fullName: 'Chaminda Dissanayake', jobTitle: 'Director of Purchasing', email: 'chaminda@wayambaelectronics.lk', phone: '+94 77 620 1188', isPrimary: true },
    { companyIdx: 2, fullName: 'Isuru Herath', jobTitle: 'Warehouse Lead', email: 'isuru@wayambaelectronics.lk', phone: '+94 77 620 1189', isPrimary: false },
    { companyIdx: 3, fullName: 'Sahan De Silva', jobTitle: 'Head of IT Projects', email: 'sahan@gallefortit.lk', phone: '+94 76 890 3312', isPrimary: true },
    { companyIdx: 3, fullName: 'Kavindi Mendis', jobTitle: 'Operations Coordinator', email: 'kavindi@gallefortit.lk', phone: '+94 76 890 3315', isPrimary: false },
    { companyIdx: 4, fullName: 'Pradeep Gunasekara', jobTitle: 'Head of Administration', email: 'pradeep@serendiblogistics.lk', phone: '+94 77 201 7744', isPrimary: true },
    { companyIdx: 4, fullName: 'Dinithi Perera', jobTitle: 'IT Infrastructure Lead', email: 'dinithi@serendiblogistics.lk', phone: '+94 77 201 7745', isPrimary: false },
    { companyIdx: 5, fullName: 'Dr. Ashan Wickrama', jobTitle: 'Operations Director', email: 'ashan@ruhunahealth.lk', phone: '+94 71 912 5500', isPrimary: true },
    { companyIdx: 5, fullName: 'Pavithra Gamage', jobTitle: 'Purchasing Officer', email: 'pavithra@ruhunahealth.lk', phone: '+94 71 912 5504', isPrimary: false },
    { companyIdx: 6, fullName: 'Gayan Rajapaksha', jobTitle: 'Factory Admin Manager', email: 'gayan@kelaniapparel.lk', phone: '+94 77 518 2201', isPrimary: true },
    { companyIdx: 6, fullName: 'Hashini Abeywickrama', jobTitle: 'Finance Controller', email: 'hashini@kelaniapparel.lk', phone: '+94 77 518 2202', isPrimary: false },
    { companyIdx: 7, fullName: 'Roshani Rodrigo', jobTitle: 'Group Purchasing Manager', email: 'roshani@negombocoastal.lk', phone: '+94 77 334 9801', isPrimary: true },
    { companyIdx: 7, fullName: 'Dilan Fernando', jobTitle: 'Systems Administrator', email: 'dilan@negombocoastal.lk', phone: '+94 77 334 9802', isPrimary: false },
    { companyIdx: 8, fullName: 'Anura Pathirana', jobTitle: 'VP Corporate Services', email: 'anura@lankamicro.lk', phone: '+94 71 800 4410', isPrimary: true },
    { companyIdx: 8, fullName: 'Sanduni Ratnayake', jobTitle: 'Branch Procurement Lead', email: 'sanduni@lankamicro.lk', phone: '+94 71 800 4411', isPrimary: false },
    { companyIdx: 9, fullName: 'Ranjith Ellawala', jobTitle: 'General Manager', email: 'ranjith@sabtrading.lk', phone: '+94 77 944 1020', isPrimary: true },
    { companyIdx: 10, fullName: 'Malith Samaraweera', jobTitle: 'Senior Partner', email: 'malith@metroeng.lk', phone: '+94 77 411 6700', isPrimary: true },
    { companyIdx: 10, fullName: 'Chathurika Jayasinghe', jobTitle: 'Office Manager', email: 'chathurika@metroeng.lk', phone: '+94 77 411 6701', isPrimary: false },
    { companyIdx: 11, fullName: 'Nimal Wijeratne', jobTitle: 'Supply Chain Lead', email: 'nimal@highlandstea.lk', phone: '+94 71 670 2300', isPrimary: true },
    { companyIdx: 12, fullName: 'Lasith Ranatunga', jobTitle: 'POS & Store Systems Head', email: 'lasith@orionsuper.lk', phone: '+94 77 750 8821', isPrimary: true },
    { companyIdx: 12, fullName: 'Upeksha Dias', jobTitle: 'Category Buyer', email: 'upeksha@orionsuper.lk', phone: '+94 77 750 8822', isPrimary: false },
    { companyIdx: 13, fullName: 'Kugathasan Siva', jobTitle: 'Proprietor', email: 'kuga@jaffnadigital.lk', phone: '+94 77 288 6140', isPrimary: true },
    { companyIdx: 14, fullName: 'Prof. Hirantha Alwis', jobTitle: 'Registrar', email: 'hirantha@thambapanni.edu.lk', phone: '+94 71 234 9001', isPrimary: true },
    { companyIdx: 14, fullName: 'Menaka Seneviratne', jobTitle: 'Bursar', email: 'menaka@thambapanni.edu.lk', phone: '+94 71 234 9002', isPrimary: false },
    { companyIdx: 15, fullName: 'Upul Gunathilaka', jobTitle: 'Former Buyer', email: 'upul@oldceylon.lk', phone: '+94 77 100 0001', isPrimary: true, isActive: false },
  ];

  const contacts = [];
  for (const ct of contactSpecs) {
    contacts.push(
      await prisma.contact.create({
        data: {
          companyId: companies[ct.companyIdx].id,
          fullName: ct.fullName,
          jobTitle: ct.jobTitle,
          email: ct.email,
          phone: ct.phone,
          isPrimary: ct.isPrimary,
          isActive: ct.isActive ?? true,
        },
      })
    );
  }

  // 5. Seed 44 Leads across all statuses (NEW, CONTACTED, QUALIFIED, UNQUALIFIED, CONVERTED)
  const sources = ['Trade Expo', 'Referral', 'Inbound Web', 'Cold Call'];
  const reps = [repNalin.id, repAmaya.id];

  // First 12 CONVERTED leads linked cleanly to first 12 companies & primary contacts
  const primaryContactsByCompany = new Map<string, string>();
  for (const ct of contacts) {
    if (ct.isPrimary) primaryContactsByCompany.set(ct.companyId, ct.id);
  }

  const convertedLeads = [];
  for (let i = 0; i < 12; i++) {
    const comp = companies[i];
    const lead = await prisma.lead.create({
      data: {
        companyName: comp.name,
        contactName: contactSpecs.find((c) => c.companyIdx === i && c.isPrimary)?.fullName ?? 'Primary Contact',
        email: contactSpecs.find((c) => c.companyIdx === i && c.isPrimary)?.email ?? null,
        phone: comp.phone,
        source: sources[i % sources.length],
        estimatedValue: 350000 + i * 115000,
        currency: 'LKR',
        status: LeadStatus.CONVERTED,
        ownerId: comp.ownerId,
        productId: products[i % 11].id,
        convertedCompanyId: comp.id,
        convertedContactId: primaryContactsByCompany.get(comp.id) ?? null,
        convertedAt: daysAgo(50 - i * 3),
        isActive: true,
      },
    });
    convertedLeads.push(lead);
  }

  // Remaining 32 active/open/unqualified leads (total = 44 leads)
  const additionalLeadSpecs: Array<{
    companyName: string;
    contactName: string;
    city: string;
    status: LeadStatus;
    est: number;
  }> = [
    { companyName: 'Colombo Dockside Marine Supplies', contactName: 'Niroshan Silva', city: 'Colombo', status: LeadStatus.QUALIFIED, est: 920000 },
    { companyName: 'Kandy Hilltop Printing Press', contactName: 'Sudath Ratnayake', city: 'Kandy', status: LeadStatus.QUALIFIED, est: 640000 },
    { companyName: 'Gampaha Metro Pharmacy Network', contactName: 'Kanchana Pieris', city: 'Gampaha', status: LeadStatus.QUALIFIED, est: 1150000 },
    { companyName: 'Matara Southern Builders Ltd', contactName: 'Janaka Abeysinghe', city: 'Matara', status: LeadStatus.QUALIFIED, est: 480000 },
    { companyName: 'Kurunegala Agro Machinery Hub', contactName: 'Thilak Jayawardena', city: 'Kurunegala', status: LeadStatus.QUALIFIED, est: 730000 },
    { companyName: 'Battaramulla Civic Engineering', contactName: 'Dinesh Karunathilake', city: 'Colombo', status: LeadStatus.QUALIFIED, est: 1380000 },
    { companyName: 'Moratuwa Timber & Furniture Exports', contactName: 'Roshan Peiris', city: 'Moratuwa', status: LeadStatus.QUALIFIED, est: 560000 },
    { companyName: 'Anuradhapura Rice Mills Group', contactName: 'Sampath Ekanayake', city: 'Anuradhapura', status: LeadStatus.QUALIFIED, est: 810000 },
    { companyName: 'Panadura Coastal Tech Retail', contactName: 'Chamil Fernando', city: 'Panadura', status: LeadStatus.CONTACTED, est: 410000 },
    { companyName: 'Piliyandala Packaging Solutions', contactName: 'Vijitha De Alwis', city: 'Piliyandala', status: LeadStatus.CONTACTED, est: 525000 },
    { companyName: 'Kadawatha Commercial Stationery', contactName: 'Manoj Perera', city: 'Kadawatha', status: LeadStatus.CONTACTED, est: 295000 },
    { companyName: 'Trincomalee Harbor Logistics', contactName: 'Suresh Nathan', city: 'Trincomalee', status: LeadStatus.CONTACTED, est: 875000 },
    { companyName: 'Badulla Tea Estate Management', contactName: 'Prasanna Hettiarachchi', city: 'Badulla', status: LeadStatus.CONTACTED, est: 615000 },
    { companyName: 'Nugegoda Legal Chambers', contactName: 'Shirani Jayakody', city: 'Nugegoda', status: LeadStatus.CONTACTED, est: 340000 },
    { companyName: 'Wattala Cold Storage (Pvt) Ltd', contactName: 'Eranga Mendis', city: 'Wattala', status: LeadStatus.CONTACTED, est: 790000 },
    { companyName: 'Kalutara Boutique Resorts', contactName: 'Hasitha Rodrigo', city: 'Kalutara', status: LeadStatus.CONTACTED, est: 455000 },
    { companyName: 'Dehiwala Dental & Medical Plaza', contactName: 'Dr. Nimmi Fonseka', city: 'Dehiwala', status: LeadStatus.NEW, est: 670000 },
    { companyName: 'Kegalle Rubber Products Co.', contactName: 'Bandula Senarath', city: 'Kegalle', status: LeadStatus.NEW, est: 495000 },
    { companyName: 'Chilaw Seafood Exporters', contactName: 'Jude Croos', city: 'Chilaw', status: LeadStatus.NEW, est: 540000 },
    { companyName: 'Homagama Tech Park Tenant Co.', contactName: 'Oshadha Wickramasinghe', city: 'Homagama', status: LeadStatus.NEW, est: 1420000 },
    { companyName: 'Kottawa Hardware & Fittings', contactName: 'Lakmal Jayaweera', city: 'Kottawa', status: LeadStatus.NEW, est: 230000 },
    { companyName: 'Maharagama Academy of Design', contactName: 'Dulani Amarasinghe', city: 'Maharagama', status: LeadStatus.NEW, est: 685000 },
    { companyName: 'Avissawella Garment Accessories', contactName: 'Indika Kumara', city: 'Avissawella', status: LeadStatus.NEW, est: 390000 },
    { companyName: 'Polonnaruwa Cooperative Bank', contactName: 'Wasantha Bandara', city: 'Polonnaruwa', status: LeadStatus.NEW, est: 950000 },
    { companyName: 'Vavuniya Northern Distributors', contactName: 'Mahendran Raj', city: 'Vavuniya', status: LeadStatus.NEW, est: 460000 },
    { companyName: 'Wellawatte Optical & Studio', contactName: 'Farook Cassim', city: 'Colombo 06', status: LeadStatus.NEW, est: 310000 },
    { companyName: 'Pettah Small Electronics Stall', contactName: 'Rizwan Mohamed', city: 'Colombo 11', status: LeadStatus.UNQUALIFIED, est: 85000 },
    { companyName: 'Ambalangoda Craft Shop', contactName: 'Sumudu Silva', city: 'Ambalangoda', status: LeadStatus.UNQUALIFIED, est: 65000 },
    { companyName: 'Dambulla Retail Corner', contactName: 'Piyal Tennakoon', city: 'Dambulla', status: LeadStatus.UNQUALIFIED, est: 95000 },
    { companyName: 'Hambantota Freelance Agency', contactName: 'Kasuni Gunawardena', city: 'Hambantota', status: LeadStatus.UNQUALIFIED, est: 110000 },
    { companyName: 'Peliyagoda Cash & Carry Mini', contactName: 'Nuwan Pradeep', city: 'Peliyagoda', status: LeadStatus.UNQUALIFIED, est: 75000 },
    { companyName: 'Beruwala Guesthouse Supply', contactName: 'Aslam Careem', city: 'Beruwala', status: LeadStatus.UNQUALIFIED, est: 120000 },
  ];

  const allLeads = [...convertedLeads];
  for (let i = 0; i < additionalLeadSpecs.length; i++) {
    const item = additionalLeadSpecs[i];
    const slug = item.companyName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14);
    allLeads.push(
      await prisma.lead.create({
        data: {
          companyName: item.companyName,
          contactName: item.contactName,
          email: `info@${slug}.lk`,
          phone: `+94 77 ${String(100 + i).padStart(3, '0')} ${String(2000 + i * 17).slice(0, 4)}`,
          source: sources[i % sources.length],
          estimatedValue: item.est,
          currency: 'LKR',
          status: item.status,
          ownerId: reps[i % reps.length],
          productId: products[i % 11].id,
          isActive: true,
        },
      })
    );
  }

  // 6. Seed 24 Opportunities across all 6 Kanban stages (obeying WON & LOST business rules)
  const STAGE_PROBABILITY: Record<OpportunityStage, number> = {
    QUALIFICATION: 20,
    NEEDS_ANALYSIS: 40,
    PROPOSAL: 60,
    NEGOTIATION: 80,
    WON: 100,
    LOST: 0,
    PROSPECTING: 20,
    PROPOSAL_SENT: 60,
  };

  const opportunitySpecs: Array<{
    title: string;
    companyIdx: number;
    leadId?: string;
    stage: OpportunityStage;
    est: number;
    dealValue?: number;
    probability?: number;
    wonLostDaysAgo?: number;
    lostReason?: string;
    expectedDaysFromNow?: number;
  }> = [
    // 12 converted from CONVERTED leads (unique leadId)
    { title: 'Ceylon Tech A3 Laser Copier Fleet', companyIdx: 0, leadId: convertedLeads[0].id, stage: OpportunityStage.WON, est: 1395000, dealValue: 1350000, wonLostDaysAgo: 42 },
    { title: 'Kandy Royal Q4 Copy Paper & Toner Lot', companyIdx: 1, leadId: convertedLeads[1].id, stage: OpportunityStage.WON, est: 830000, dealValue: 815000, wonLostDaysAgo: 35 },
    { title: 'Wayamba UPS & Gigabit Switch Bulk Order', companyIdx: 2, leadId: convertedLeads[2].id, stage: OpportunityStage.WON, est: 1650000, dealValue: 1590000, wonLostDaysAgo: 28 },
    { title: 'Galle Fort IT Office Monitor Rollout', companyIdx: 3, leadId: convertedLeads[3].id, stage: OpportunityStage.NEGOTIATION, est: 965000, dealValue: 965000, expectedDaysFromNow: 12 },
    { title: 'Serendib Logistics HQ Boardroom Upgrade', companyIdx: 4, leadId: convertedLeads[4].id, stage: OpportunityStage.WON, est: 1120000, dealValue: 1085000, wonLostDaysAgo: 18 },
    { title: 'Ruhuna Diagnostics Biometric & UPS Supply', companyIdx: 5, leadId: convertedLeads[5].id, stage: OpportunityStage.PROPOSAL, est: 760000, dealValue: 760000, expectedDaysFromNow: 18 },
    { title: 'Kelani Apparel Factory Ergonomic Seating', companyIdx: 6, leadId: convertedLeads[6].id, stage: OpportunityStage.LOST, est: 1020000, dealValue: 1020000, wonLostDaysAgo: 22, lostReason: 'Competitor offered 60-day credit terms' },
    { title: 'Negombo Hospitality POS Printer Refresh', companyIdx: 7, leadId: convertedLeads[7].id, stage: OpportunityStage.WON, est: 855000, dealValue: 855000, wonLostDaysAgo: 10 },
    { title: 'Lanka Microfinance Branch Network Switches', companyIdx: 8, leadId: convertedLeads[8].id, stage: OpportunityStage.NEGOTIATION, est: 1770000, dealValue: 1770000, expectedDaysFromNow: 9 },
    { title: 'Sabaragamuwa Office Shredder & Paper Contract', companyIdx: 9, leadId: convertedLeads[9].id, stage: OpportunityStage.LOST, est: 440000, dealValue: 440000, wonLostDaysAgo: 15, lostReason: 'Price variance vs. direct import bid' },
    { title: 'Metro Engineering CAD Workstation Monitors', companyIdx: 10, leadId: convertedLeads[10].id, stage: OpportunityStage.PROPOSAL, est: 1158000, dealValue: 1158000, expectedDaysFromNow: 21 },
    { title: 'Highlands Tea Packers Admin Equipment Lot', companyIdx: 11, leadId: convertedLeads[11].id, stage: OpportunityStage.QUALIFICATION, est: 680000, dealValue: 680000, expectedDaysFromNow: 30 },

    // 12 additional opportunities (total = 24)
    { title: 'Orion Supermarkets 15-Store POS Bundle', companyIdx: 12, stage: OpportunityStage.WON, est: 2850000, dealValue: 2790000, wonLostDaysAgo: 6 },
    { title: 'Jaffna Digital Hub UPS & Switch Stocking', companyIdx: 13, stage: OpportunityStage.NEGOTIATION, est: 1240000, dealValue: 1240000, expectedDaysFromNow: 7 },
    { title: 'Thambapanni Institute Lecture Hall Project', companyIdx: 14, stage: OpportunityStage.PROPOSAL, est: 2150000, dealValue: 2150000, expectedDaysFromNow: 25 },
    { title: 'Ceylon Tech Annual Toner Replenishment', companyIdx: 0, stage: OpportunityStage.WON, est: 672000, dealValue: 672000, wonLostDaysAgo: 68 },
    { title: 'Serendib Logistics Warehouse Biometric Gates', companyIdx: 4, stage: OpportunityStage.LOST, est: 544000, dealValue: 544000, wonLostDaysAgo: 52, lostReason: 'Budget frozen until Q1 fiscal review' },
    { title: 'Kandy Royal Ergonomic Chair Showroom Stock', companyIdx: 1, stage: OpportunityStage.NEEDS_ANALYSIS, est: 680000, dealValue: 680000, expectedDaysFromNow: 35 },
    { title: 'Galle Fort IT Backup Power Expansion', companyIdx: 3, stage: OpportunityStage.WON, est: 744000, dealValue: 720000, wonLostDaysAgo: 80 },
    { title: 'Wayamba Electronics Q1 Monitor Allocation', companyIdx: 2, stage: OpportunityStage.PROPOSAL, est: 1447500, dealValue: 1447500, expectedDaysFromNow: 14 },
    { title: 'Lanka Microfinance HQ Copier Lease Buyout', companyIdx: 8, stage: OpportunityStage.LOST, est: 930000, dealValue: 930000, wonLostDaysAgo: 31, lostReason: 'Stock lead time exceeded 14-day SLA' },
    { title: 'Kelani Apparel HR Attendance Terminals', companyIdx: 6, stage: OpportunityStage.NEEDS_ANALYSIS, est: 408000, dealValue: 408000, expectedDaysFromNow: 11 },
    { title: 'Ruhuna Healthcare A4 Paper Annual Tender', companyIdx: 5, stage: OpportunityStage.QUALIFICATION, est: 990000, dealValue: 990000, expectedDaysFromNow: 40 },
    { title: 'Orion Supermarkets Back-Office Chair Lot', companyIdx: 12, stage: OpportunityStage.LOST, est: 680000, dealValue: 680000, wonLostDaysAgo: 9, lostReason: 'Competitor bundled free Colombo delivery' },
  ];

  const opportunities = [];
  for (let i = 0; i < opportunitySpecs.length; i++) {
    const spec = opportunitySpecs[i];
    const comp = companies[spec.companyIdx];
    opportunities.push(
      await prisma.opportunity.create({
        data: {
          title: spec.title,
          companyId: comp.id,
          contactId: primaryContactsByCompany.get(comp.id) ?? null,
          leadId: spec.leadId ?? null,
          productId: products[i % 11].id,
          ownerId: comp.ownerId === manager.id ? repNalin.id : comp.ownerId,
          stage: spec.stage,
          estimatedValue: spec.est,
          dealValue: spec.dealValue ?? spec.est,
          probability: spec.probability ?? STAGE_PROBABILITY[spec.stage],
          currency: 'LKR',
          expectedCloseDate: spec.expectedDaysFromNow ? daysFromNow(spec.expectedDaysFromNow) : null,
          wonLostDate: spec.wonLostDaysAgo !== undefined ? daysAgo(spec.wonLostDaysAgo) : null,
          lostReason: spec.lostReason ?? null,
          isActive: true,
        },
      })
    );
  }

  // 7. Seed 34 Tasks (with past-due tasks for overdue alerts and completedAt for COMPLETED)
  const taskTitles = [
    'Send revised LKR wholesale quotation',
    'Follow up with Procurement Manager on credit terms',
    'Schedule onsite equipment demo in Colombo',
    'Verify warehouse stock availability with Operations',
    'Confirm delivery schedule & tax invoice details',
    'Qualification discovery call with prospective buyer',
    'Share technical datasheet for UPS & Gigabit switches',
    'Review competitor pricing objection with Head of Sales',
  ];

  const tasks = [];
  for (let i = 0; i < 34; i++) {
    let status: TaskStatus = TaskStatus.TODO;
    let dueDate = daysFromNow((i % 10) + 1);
    let completedAt: Date | null = null;

    if (i < 10) {
      // 10 deliberately past-due open tasks to highlight overdue alerts
      status = i % 2 === 0 ? TaskStatus.TODO : TaskStatus.IN_PROGRESS;
      dueDate = daysAgo((i % 7) + 1);
    } else if (i < 14) {
      // 4 due today
      status = TaskStatus.IN_PROGRESS;
      dueDate = new Date();
    } else if (i < 28) {
      // 14 completed tasks with valid completedAt
      status = TaskStatus.COMPLETED;
      dueDate = daysAgo(i - 8);
      completedAt = daysAgo(i - 9);
    } else if (i >= 32) {
      status = TaskStatus.CANCELLED;
      dueDate = daysAgo(5);
    }

    const opp = opportunities[i % opportunities.length];
    const lead = allLeads[12 + (i % 20)];
    tasks.push(
      await prisma.task.create({
        data: {
          title: `${taskTitles[i % taskTitles.length]} (#${i + 1})`,
          description: 'Simulated follow-up SLA task for LankaTrade B2B wholesale workflow verification.',
          priority:
            i % 4 === 0
              ? TaskPriority.URGENT
              : i % 4 === 1
                ? TaskPriority.HIGH
                : i % 4 === 2
                  ? TaskPriority.MEDIUM
                  : TaskPriority.LOW,
          status,
          dueDate,
          completedAt,
          assignedToId: i % 2 === 0 ? repNalin.id : repAmaya.id,
          companyId: opp.companyId,
          opportunityId: i % 3 !== 0 ? opp.id : null,
          leadId: i % 3 === 0 ? lead.id : null,
          isActive: true,
        },
      })
    );
  }

  // 8. Seed 56 Activity Logs (Timeline entries across Companies, Leads, Opportunities)
  const activityTypes: ActivityType[] = [
    ActivityType.CALL,
    ActivityType.EMAIL,
    ActivityType.MEETING,
    ActivityType.NOTE,
    ActivityType.FOLLOW_UP,
    ActivityType.STAGE_CHANGE,
    ActivityType.CONVERSION,
  ];

  for (let i = 0; i < 56; i++) {
    const opp = opportunities[i % opportunities.length];
    const comp = companies[i % 15];
    const type = activityTypes[i % activityTypes.length];
    await prisma.activity.create({
      data: {
        type,
        subject: `${type} — ${opp.title.slice(0, 60)}`,
        summary: `Simulated ${type.toLowerCase()} interaction logged for LankaTrade B2B client follow-up.`,
        occurredAt: daysAgo(i % 45),
        userId: i % 3 === 0 ? manager.id : i % 2 === 0 ? repNalin.id : repAmaya.id,
        companyId: comp.id,
        contactId: primaryContactsByCompany.get(comp.id) ?? null,
        opportunityId: opp.id,
        leadId: i < 12 ? convertedLeads[i].id : allLeads[12 + (i % 20)].id,
      },
    });
  }

  // 9. Seed 6 Sample AI Drafts (PENDING_APPROVAL, APPROVED, SENT)
  await prisma.aiDraft.createMany({
    data: [
      {
        templateType: AiTemplateType.QUOTE_FOLLOW_UP,
        engineSource: AiEngineSource.LOCAL_TEMPLATE,
        status: AiDraftStatus.PENDING_APPROVAL,
        subject: 'Follow-Up: Wholesale Quotation for Galle Fort IT Office Monitor Rollout (LKR 965,000.00)',
        body: 'Dear Sahan De Silva,\n\nThank you for reviewing our LKR 965,000.00 wholesale quotation for the Business 27-Inch IPS Docking Monitors. Please let us know if you would like to confirm delivery timelines to Galle.\n\nBest regards,\nAmaya Silva\nLankaTrade Solutions',
        createdById: repAmaya.id,
        opportunityId: opportunities[3].id,
      },
      {
        templateType: AiTemplateType.NEGOTIATION_CHECKIN,
        engineSource: AiEngineSource.LOCAL_TEMPLATE,
        status: AiDraftStatus.PENDING_APPROVAL,
        subject: 'Next Steps: Lanka Microfinance Branch Network Switches (LKR 1,770,000.00)',
        body: 'Dear Anura Pathirana,\n\nFollowing our discussion regarding the Enterprise 24-Port Gigabit Managed Switches (LKR 1,770,000.00), we are ready to finalize allocation from our Colombo warehouse upon your confirmation.\n\nBest regards,\nNalin Fernando\nLankaTrade Solutions',
        createdById: repNalin.id,
        opportunityId: opportunities[8].id,
      },
      {
        templateType: AiTemplateType.QUALIFICATION_OUTREACH,
        engineSource: AiEngineSource.LOCAL_TEMPLATE,
        status: AiDraftStatus.PENDING_APPROVAL,
        subject: 'LankaTrade Wholesale Inquiry — Colombo Dockside Marine Supplies',
        body: 'Dear Niroshan Silva,\n\nThank you for connecting with LankaTrade Solutions. We would love to schedule a brief call to confirm your LKR 920,000.00 equipment requirements and preferred delivery schedule.\n\nBest regards,\nNalin Fernando\nLankaTrade Solutions',
        createdById: repNalin.id,
        leadId: allLeads[12].id,
      },
      {
        templateType: AiTemplateType.QUOTE_FOLLOW_UP,
        engineSource: AiEngineSource.LOCAL_TEMPLATE,
        status: AiDraftStatus.APPROVED,
        subject: 'Quotation Check-In: Jaffna Digital Hub UPS & Switch Stocking (LKR 1,240,000.00)',
        body: 'Dear Kugathasan Siva,\n\nChecking in on our LKR 1,240,000.00 quotation for your upcoming UPS and Switch stock order.\n\nBest regards,\nAmaya Silva\nLankaTrade Solutions',
        createdById: repAmaya.id,
        approvedById: repAmaya.id,
        approvedAt: daysAgo(1),
        opportunityId: opportunities[13].id,
      },
      {
        templateType: AiTemplateType.QUOTE_FOLLOW_UP,
        engineSource: AiEngineSource.LOCAL_TEMPLATE,
        status: AiDraftStatus.SENT,
        subject: 'Thank You: Orion Supermarkets 15-Store POS Bundle Confirmation (LKR 2,790,000.00)',
        body: 'Dear Lasith Ranatunga,\n\nThank you for confirming the LKR 2,790,000.00 ThermalPOS Bundle order with LankaTrade Solutions.\n\nBest regards,\nNalin Fernando\nLankaTrade Solutions',
        createdById: repNalin.id,
        approvedById: repNalin.id,
        approvedAt: daysAgo(6),
        sentAt: daysAgo(6),
        opportunityId: opportunities[12].id,
      },
      {
        templateType: AiTemplateType.QUALIFICATION_OUTREACH,
        engineSource: AiEngineSource.LOCAL_TEMPLATE,
        status: AiDraftStatus.REJECTED,
        subject: 'Initial Outreach — Kandy Hilltop Printing Press',
        body: 'Draft superseded after direct phone conversation.',
        createdById: repAmaya.id,
        leadId: allLeads[13].id,
      },
    ],
  });

  // 10. Seed Initial Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        actorId: admin.id,
        action: 'USER_DEACTIVATED',
        entityType: 'USER',
        entityId: inactiveUser.id,
        previousState: { isActive: true },
        newState: { isActive: false },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(30),
      },
      {
        actorId: manager.id,
        action: 'PRODUCT_DEACTIVATED',
        entityType: 'PRODUCT',
        entityId: products[11].id,
        previousState: { sku: 'LT-ELC-099', isActive: true },
        newState: { sku: 'LT-ELC-099', isActive: false },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(25),
      },
      {
        actorId: manager.id,
        action: 'COMPANY_DEACTIVATED',
        entityType: 'COMPANY',
        entityId: companies[15].id,
        previousState: { name: companies[15].name, isActive: true },
        newState: { name: companies[15].name, isActive: false },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(20),
      },
      {
        actorId: repNalin.id,
        action: 'LEAD_CONVERTED',
        entityType: 'LEAD',
        entityId: convertedLeads[0].id,
        previousState: { status: 'QUALIFIED' },
        newState: { status: 'CONVERTED', opportunityId: opportunities[0].id },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(45),
      },
      {
        actorId: repNalin.id,
        action: 'OPPORTUNITY_WON',
        entityType: 'OPPORTUNITY',
        entityId: opportunities[12].id,
        previousState: { stage: 'NEGOTIATION' },
        newState: { stage: 'WON', dealValue: 2790000, currency: 'LKR' },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(6),
      },
      {
        actorId: repAmaya.id,
        action: 'OPPORTUNITY_LOST',
        entityType: 'OPPORTUNITY',
        entityId: opportunities[6].id,
        previousState: { stage: 'NEGOTIATION' },
        newState: { stage: 'LOST', lostReason: 'Competitor offered 60-day credit terms' },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(22),
      },
      {
        actorId: repNalin.id,
        action: 'AI_DRAFT_APPROVED',
        entityType: 'AI_DRAFT',
        entityId: opportunities[12].id,
        previousState: { status: 'PENDING_APPROVAL' },
        newState: { status: 'APPROVED' },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(6),
      },
      {
        actorId: inactiveUser.id,
        action: 'LOGIN_BLOCKED',
        entityType: 'USER',
        entityId: inactiveUser.id,
        previousState: { isActive: false },
        newState: { reason: 'Inactive account attempted login' },
        ipAddress: '127.0.0.1',
        createdAt: daysAgo(3),
      },
    ],
  });

  console.log('Seed completed cleanly!');
  console.log('Simulated Login Accounts (Password for all: LankaTrade@2026):');
  console.log(`  - ADMIN:                ${admin.email} (isActive: true)`);
  console.log(`  - SALES_MANAGER:        ${manager.email} (isActive: true)`);
  console.log(`  - SALES_REPRESENTATIVE: ${repNalin.email} (isActive: true)`);
  console.log(`  - SALES_REPRESENTATIVE: ${repAmaya.email} (isActive: true)`);
  console.log(`  - INACTIVE TEST USER:   ${inactiveUser.email} (isActive: false)`);
  console.log('Counts: 5 users, 12 products, 16 companies, 28 contacts, 44 leads, 24 opportunities, 34 tasks, 56 activities, 6 AI drafts, 8 audit_logs.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
