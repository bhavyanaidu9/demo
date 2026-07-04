import asyncio
import datetime
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text, delete

# Import config, engine, Base and models
from app.config import settings
from app.database import Base, async_session
from app.models.models import (
    User, UserRole, BuilderProfile, SpecializationType, PortfolioItem,
    Project, ProjectStatus, Quote, QuoteStatus, ProjectMilestone, MilestoneStatus,
    ProjectDocument, Message, Payment, PaymentStatus, Review
)
from app.utils.auth import hash_password


async def seed_data():
    print("[INFO] Starting database seeding...")
    async with async_session() as session:
        # 1. Clean existing records (avoid unique constraint violations on re-run)
        print("[INFO] Cleaning existing data...")
        await session.execute(delete(Review))
        await session.execute(delete(Payment))
        await session.execute(delete(ProjectDocument))
        await session.execute(delete(ProjectMilestone))
        await session.execute(delete(Message))
        await session.execute(delete(Quote))
        await session.execute(delete(Project))
        await session.execute(delete(PortfolioItem))
        await session.execute(delete(BuilderProfile))
        await session.execute(delete(User))
        await session.commit()

        # 2. Add Customers & Admin
        print("[INFO] Creating customer and admin accounts...")
        cust1 = User(
            email="customer1@example.com",
            password_hash=hash_password("password123"),
            role=UserRole.customer.value,
            name="Alice Vance",
            phone="555-0101"
        )
        cust2 = User(
            email="customer2@example.com",
            password_hash=hash_password("password123"),
            role=UserRole.customer.value,
            name="Bob Sterling",
            phone="555-0102"
        )
        admin = User(
            email="admin@buildconnect.com",
            password_hash=hash_password("password123"),
            role="admin",
            name="Platform Administrator",
            phone="555-0000"
        )
        session.add_all([cust1, cust2, admin])
        await session.flush()

        # 3. Add Builders and their Profiles
        print("[INFO] Creating builder accounts and profiles...")
        builders = []
        builder_data = [
            {
                "email": "builder1@example.com",
                "name": "Apex Residential Builders",
                "business_name": "Apex Residential Contracting",
                "specialization": SpecializationType.residential.value,
                "years_experience": 12,
                "service_areas": ["Seattle", "Bellevue", "Redmond"],
                "budget_min": 50000,
                "budget_max": 750000,
                "bio": "Premier home building and luxury villa design contractor.",
                "is_verified": True,
                "verification_notes": "Business license and general liability insurance verified.",
                "avg_rating": 4.8
            },
            {
                "email": "builder2@example.com",
                "name": "Greenwood Renovation Co.",
                "business_name": "Greenwood Renovation Ltd.",
                "specialization": SpecializationType.renovation.value,
                "years_experience": 8,
                "service_areas": ["Portland", "Beaverton"],
                "budget_min": 10000,
                "budget_max": 250000,
                "bio": "Sustainable, eco-friendly home remodeling and additions.",
                "is_verified": True,
                "verification_notes": "EPA lead-safe certification confirmed.",
                "avg_rating": 4.5
            },
            {
                "email": "builder3@example.com",
                "name": "Summit Commercial Builders",
                "business_name": "Summit Commercial Group",
                "specialization": SpecializationType.commercial.value,
                "years_experience": 15,
                "service_areas": ["Seattle", "Tacoma", "Olympia"],
                "budget_min": 150000,
                "budget_max": 3000000,
                "bio": "Specialized in office space fit-outs, warehousing, and commercial structural builds.",
                "is_verified": False,
                "verification_notes": "Pending updated bonding insurance submission.",
                "avg_rating": 4.2
            },
            {
                "email": "builder4@example.com",
                "name": "Nova Craft Remodels",
                "business_name": "Nova Craft Renovation Studios",
                "specialization": SpecializationType.renovation.value,
                "years_experience": 5,
                "service_areas": ["Vancouver", "Burnaby"],
                "budget_min": 5000,
                "budget_max": 120000,
                "bio": "Kitchen and bathroom remodeling done with precision and custom cabinetry.",
                "is_verified": True,
                "verification_notes": "Verified business identity and local registry.",
                "avg_rating": 4.9
            },
            {
                "email": "builder5@example.com",
                "name": "Vanguard Builders",
                "business_name": "Vanguard Construction Services",
                "specialization": SpecializationType.residential.value,
                "years_experience": 20,
                "service_areas": ["San Francisco", "Oakland", "San Jose"],
                "budget_min": 100000,
                "budget_max": 5000000,
                "bio": "Modernist architecture, steel-frame residential constructions, and structural engineering.",
                "is_verified": True,
                "verification_notes": "All credentials and structural certifications verified.",
                "avg_rating": 4.7
            }
        ]

        for bd in builder_data:
            user = User(
                email=bd["email"],
                password_hash=hash_password("password123"),
                role=UserRole.builder.value,
                name=bd["name"],
                phone="555-1000"
            )
            session.add(user)
            await session.flush()

            profile = BuilderProfile(
                user_id=user.id,
                business_name=bd["business_name"],
                specialization=bd["specialization"],
                years_experience=bd["years_experience"],
                service_areas=bd["service_areas"],
                budget_range_min=bd["budget_min"],
                budget_range_max=bd["budget_max"],
                bio=bd["bio"],
                is_verified=bd["is_verified"],
                verification_notes=bd["verification_notes"],
                avg_rating=bd["avg_rating"]
            )
            session.add(profile)
            builders.append(profile)
        await session.flush()

        # 4. Add Portfolio Items
        print("[INFO] Seeding builder portfolios...")
        for b in builders:
            p_item1 = PortfolioItem(
                builder_id=b.user_id,
                image_url="https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
                title="Modern Contemporary Villa",
                description="Custom architected 4-bedroom villa featuring floor-to-ceiling glass paneling and smart-home integration.",
                project_date=datetime.date(2025, 4, 15)
            )
            p_item2 = PortfolioItem(
                builder_id=b.user_id,
                image_url="https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80",
                title="Chef Kitchen Renovations",
                description="Renovated a tight kitchen space into an open-concept chef sanctuary with custom wood paneling and marble countertops.",
                project_date=datetime.date(2024, 10, 2)
            )
            session.add_all([p_item1, p_item2])
        await session.flush()

        # 5. Add Projects
        print("[INFO] Creating sample projects...")
        # Project 1: Completed project with a hired builder and review
        proj1 = Project(
            customer_id=cust1.id,
            title="Complete Master Bath Renovation",
            description="Looking to gut and remodel our outdated master bathroom. Need walk-in tile shower, double vanity, and heated floors.",
            project_type=SpecializationType.renovation.value,
            location="Seattle",
            budget_range="$15,000 - $25,000",
            desired_timeline="1 Month",
            status=ProjectStatus.completed.value
        )

        # Project 2: Hired project currently in progress with active milestone
        proj2 = Project(
            customer_id=cust1.id,
            title="Detached Backyard Studio Build",
            description="Need a modern 250 sqft backyard office/studio built. Must have electricity, insulation, drywall, and double doors.",
            project_type=SpecializationType.residential.value,
            location="Seattle",
            budget_range="$40,000 - $60,000",
            desired_timeline="3 Months",
            status=ProjectStatus.in_progress.value
        )

        # Project 3: Open project with quotes
        proj3 = Project(
            customer_id=cust2.id,
            title="Modern Office Space Fit-out",
            description="Commercial remodeling of a 2,000 sqft blank concrete office suite. Buildout needed for 3 private offices, conference room, and kitchen nook.",
            project_type=SpecializationType.commercial.value,
            location="Seattle",
            budget_range="$80,000 - $120,000",
            desired_timeline="2 Months",
            status=ProjectStatus.open.value
        )

        session.add_all([proj1, proj2, proj3])
        await session.flush()

        # 6. Add Quotes
        print("[INFO] Submitting quotes...")
        # Quote on Project 1 (Accepted)
        q1 = Quote(
            project_id=proj1.id,
            builder_id=builders[3].user_id,  # Nova Craft Remodels (Builder 4)
            cost=19500.00,
            timeline_estimate="4 weeks",
            materials_notes="Includes premium Italian marble tiling, custom cabinetry, and delta fixtures.",
            warranty_period="2 Years structural and plumbing",
            status=QuoteStatus.accepted.value
        )

        # Quote on Project 2 (Accepted)
        q2 = Quote(
            project_id=proj2.id,
            builder_id=builders[0].user_id,  # Apex Residential (Builder 1)
            cost=48000.00,
            timeline_estimate="8 weeks",
            materials_notes="Eco-foam insulation, double-paned vinyl doors, standing seam metal roof.",
            warranty_period="5 Years structural warranty",
            status=QuoteStatus.accepted.value
        )

        # Quotes on Project 3 (Pending & Rejected)
        q3_builder3 = Quote(
            project_id=proj3.id,
            builder_id=builders[2].user_id,  # Summit Commercial (Builder 3)
            cost=95000.00,
            timeline_estimate="6 weeks",
            materials_notes="Includes metal studs, soundproof drywall, basic office lighting, carpet tile flooring.",
            warranty_period="1 Year general warranty",
            status=QuoteStatus.pending.value
        )
        q3_builder5 = Quote(
            project_id=proj3.id,
            builder_id=builders[4].user_id,  # Vanguard Builders (Builder 5)
            cost=115000.00,
            timeline_estimate="8 weeks",
            materials_notes="Acoustic tiling, premium modern fixtures, aluminum glass partitions, custom hardwood features.",
            warranty_period="3 Years warranty",
            status=QuoteStatus.pending.value
        )

        session.add_all([q1, q2, q3_builder3, q3_builder5])
        await session.flush()

        # 7. Add Milestones & Payments for active project
        print("[INFO] Tracking project milestones & payments...")
        ms1 = ProjectMilestone(
            project_id=proj2.id,
            title="Foundation & Framing",
            description="Pouring concrete pad, installing structural lumber framing, and exterior sheathing.",
            status=MilestoneStatus.done.value,
            due_date=datetime.date(2026, 8, 1),
            completed_at=datetime.datetime.utcnow() - datetime.timedelta(days=15)
        )
        ms2 = ProjectMilestone(
            project_id=proj2.id,
            title="Roofing & Utilities Rough-in",
            description="Installing roof panels, pulling wiring and routing outlets, roughing plumbing.",
            status=MilestoneStatus.in_progress.value,
            due_date=datetime.date(2026, 9, 1)
        )
        ms3 = ProjectMilestone(
            project_id=proj2.id,
            title="Drywall, Paint & Finishes",
            description="Insulation, hanging drywall, mudding, painting, and fitting out lighting and floor trims.",
            status=MilestoneStatus.pending.value,
            due_date=datetime.date(2026, 10, 1)
        )

        session.add_all([ms1, ms2, ms3])
        await session.flush()

        # Payments linked to milestones
        pay1 = Payment(
            project_id=proj2.id,
            milestone_id=ms1.id,
            amount=16000.00,
            status=PaymentStatus.paid.value,
            paid_at=datetime.datetime.utcnow() - datetime.timedelta(days=14)
        )
        pay2 = Payment(
            project_id=proj2.id,
            milestone_id=ms2.id,
            amount=16000.00,
            status=PaymentStatus.pending.value
        )

        session.add_all([pay1, pay2])
        await session.flush()

        # 8. Add Messages
        print("[INFO] Seeding thread messages...")
        msg1 = Message(
            project_id=proj2.id,
            sender_id=cust1.id,
            content="Hi Apex! Quick question, are we still on track to finish the concrete framing this Friday?"
        )
        msg2 = Message(
            project_id=proj2.id,
            sender_id=builders[0].user_id,
            content="Hi Alice, yes! Concrete is fully cured and framing starts tomorrow morning. We will have the framing done by Friday afternoon as planned."
        )
        session.add_all([msg1, msg2])

        # 9. Add Review on Completed Project
        print("[INFO] Adding project reviews...")
        rev = Review(
            project_id=proj1.id,
            builder_id=builders[3].user_id,  # Nova Craft Remodels
            customer_id=cust1.id,
            rating=5,
            comment="Incredible attention to detail. The bathroom looks like a 5-star hotel spa. Nova Craft was communicative, clean, and finished 3 days early. Highly recommend!"
        )
        session.add(rev)

        # Commit everything to the DB
        await session.commit()
        print("[SUCCESS] Database successfully seeded with demo mock data!")


if __name__ == "__main__":
    # Create event loop and seed
    asyncio.run(seed_data())
