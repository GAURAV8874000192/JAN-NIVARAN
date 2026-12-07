"""Seed JAN NIVARAN demo departments and government catalogue based on NIC IGOD; State/UT portfolios are standardized routing categories, not exact local organograms.

Safe to run repeatedly: existing department names are skipped, not deleted.
Central ministry/department names are a broad Union Government directory.
State/UT labels are common functional portfolios; exact official names and
structures vary by State/UT and should be verified against the relevant government.
"""
from app import app
from database import db
from models import Department

# Original departments — retained from the existing seed_departments.py
# These records are not deleted or renamed.
demo_departments = [
    ("Public Grievances", "General public grievance services"),
    ("Education", "Education related grievances"),
    ("Health", "Public health related grievances"),
    ("Agriculture", "Agriculture related grievances"),
    ("Rural Development", "Rural development related grievances"),
    ("Urban Development", "Urban development related grievances"),
    ("Revenue", "Revenue and land related grievances"),
    ("Transport", "Transport related grievances"),
    ("Electricity", "Electricity related grievances"),
    ("Water Supply", "Water supply related grievances")
]

CENTRAL_MINISTRIES = [
"AYUSH", "Agriculture and Farmers Welfare", "Chemicals and Fertilizers", "Civil Aviation", "Coal",
"Commerce and Industry", "Communications", "Consumer Affairs, Food and Public Distribution", "Cooperation",
"Corporate Affairs", "Culture", "Defence", "Development of North Eastern Region", "Earth Sciences", "Education",
"Electronics and Information Technology", "Environment, Forest and Climate Change", "External Affairs", "Finance",
"Fisheries, Animal Husbandry and Dairying", "Food Processing Industries", "Health and Family Welfare",
"Heavy Industries", "Home Affairs", "Housing and Urban Affairs", "Information and Broadcasting", "Jal Shakti",
"Labour and Employment", "Law and Justice", "Micro, Small and Medium Enterprises", "Mines", "Minority Affairs",
"New and Renewable Energy", "Panchayati Raj", "Parliamentary Affairs", "Personnel, Public Grievances and Pensions",
"Petroleum and Natural Gas", "Planning", "Ports, Shipping and Waterways", "Power", "Railways",
"Road Transport and Highways", "Rural Development", "Science and Technology", "Skill Development and Entrepreneurship",
"Social Justice and Empowerment", "Statistics and Programme Implementation", "Steel", "Textiles", "Tourism",
"Tribal Affairs", "Women and Child Development", "Youth Affairs and Sports"
]

CENTRAL_DEPARTMENTS = [
"Department for Promotion of Industry and Internal Trade", "Department of Administrative Reforms and Public Grievances",
"Department of Agricultural Research and Education", "Department of Agriculture and Farmers Welfare",
"Department of Animal Husbandry and Dairying", "Department of Biotechnology", "Department of Border Management", "Department of Capital Development",
"Department of Chemicals and Petro-Chemicals", "Department of Commerce", "Department of Consumer Affairs",
"Department of Defence", "Department of Defence Production", "Department of Defence Research and Development",
"Department of Drinking Water and Sanitation", "Department of Economic Affairs", "Department of Empowerment of Persons with Disabilities",
"Department of Ex-Servicemen Welfare", "Department of Expenditure", "Department of Fertilizers",
"Department of Financial Services", "Department of Fisheries", "Department of Food and Public Distribution",
"Department of Health and Family Welfare", "Department of Health Research", "Department of Higher Education",
"Department of Home", "Department of Investment and Public Asset Management", "Department of Justice",
"Department of Land Resources", "Department of Legal Affairs", "Department of Military Affairs",
"Department of Official Language", "Department of Pension and Pensioners Welfare", "Department of Personnel and Training",
"Department of Pharmaceuticals", "Department of Posts", "Department of Public Enterprises", "Department of Revenue",
"Department of Rural Development", "Department of School Education and Literacy", "Department of Science and Technology",
"Department of Scientific and Industrial Research", "Department of Social Justice and Empowerment", "Department of Sports",
"Department of Telecommunications", "Department of Urban Development", "Department of Water Resources, River Development and Ganga Rejuvenation",
"Department of Youth Affairs", "Legislative Department"
]

INDEPENDENT_DEPARTMENTS = ["Department of Atomic Energy", "Department of Space"]

STATES_UTS = [
"Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
"Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
"Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
"Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
"Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"
]

STATE_FUNCTIONS = [
"Agriculture and Farmers Welfare", "Animal Husbandry and Veterinary Services", "Cooperation",
"Education / School Education", "Higher and Technical Education", "Finance and Treasury", "Food and Civil Supplies",
"Health and Family Welfare", "Home Affairs / Police", "Industries and Commerce", "Labour and Employment",
"Land Revenue and Registration", "Public Works Department (PWD)", "Rural Development and Panchayati Raj",
"Urban Development / Municipal Administration", "Water Resources / Irrigation", "Public Health Engineering / Water Supply",
"Power / Energy", "Transport", "Women and Child Development", "Social Welfare / Social Justice",
"Tribal Welfare", "Forest and Environment", "Tourism and Culture", "IT and Electronics",
"Skill Development and Employment", "Disaster Management", "Housing", "Food Processing", "Fisheries",
"Minority Welfare", "Medical Education", "Law and Justice", "Planning and Statistics"
]

LOCAL_BODIES = [
"District Administration / Collectorate", "District Magistrate Office", "Municipal Corporation",
"Municipality / Municipal Council", "Nagar Panchayat", "Zila Panchayat", "Block Development Office",
"Gram Panchayat", "Development Authority", "District Rural Development Agency"
]


entries = list(demo_departments)
entries += [(f"Central Ministry | {name}", f"Union Government Ministry: {name}") for name in CENTRAL_MINISTRIES]
entries += [(f"Central Department | {name}", f"Union Government Department: {name}") for name in CENTRAL_DEPARTMENTS]
entries += [(f"Independent Central Department | {name}", f"Independent Union Government Department: {name}") for name in INDEPENDENT_DEPARTMENTS]

for state in STATES_UTS:
    entries += [
        (f"State / UT | {state} | {name}",
         f"Common functional portfolio for {state}; verify exact official nomenclature locally: {name}")
        for name in STATE_FUNCTIONS
    ]
    entries += [
        (f"Local Government | {state} | {name}",
         f"Local / district-level public office category for {state}: {name}")
        for name in LOCAL_BODIES
    ]

with app.app_context():
    added_count = 0
    skipped_count = 0

    for name, description in entries:
        existing = Department.query.filter_by(name=name).first()
        if existing:
            # Keep existing records intact; reactivate them if they were disabled.
            if not existing.is_active:
                existing.is_active = True
            skipped_count += 1
        else:
            db.session.add(
                Department(name=name, description=description, is_active=True)
            )
            added_count += 1

    db.session.commit()

    print("JAN NIVARAN department seeding completed!")
    print("Catalogue entries processed:", len(entries))
    print("New departments added:", added_count)
    print("Already existing departments skipped:", skipped_count)
    print("Total departments in database:", Department.query.count())
    print("Active departments:", Department.query.filter_by(is_active=True).count())
