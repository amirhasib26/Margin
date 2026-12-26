-- Reference data only (no users, notes or activity). Admins can edit all of it in /admin/catalog.
insert into public.institutions (name, slug, kind, city) values
 ('University of Dhaka','university-of-dhaka','university','Dhaka'),
 ('Bangladesh University of Engineering and Technology','buet','university','Dhaka'),
 ('University of Rajshahi','university-of-rajshahi','university','Rajshahi'),
 ('University of Chittagong','university-of-chittagong','university','Chattogram'),
 ('Jahangirnagar University','jahangirnagar-university','university','Savar'),
 ('Jagannath University','jagannath-university','university','Dhaka'),
 ('Khulna University','khulna-university','university','Khulna'),
 ('Shahjalal University of Science and Technology','sust','university','Sylhet'),
 ('Bangladesh University of Textiles','butex','university','Dhaka'),
 ('Khulna University of Engineering & Technology','kuet','university','Khulna'),
 ('Rajshahi University of Engineering & Technology','ruet','university','Rajshahi'),
 ('Chittagong University of Engineering & Technology','cuet','university','Chattogram'),
 ('Bangladesh Agricultural University','bau','university','Mymensingh'),
 ('National University, Bangladesh','national-university','university','Gazipur'),
 ('North South University','north-south-university','university','Dhaka'),
 ('BRAC University','brac-university','university','Dhaka'),
 ('Independent University, Bangladesh','iub','university','Dhaka'),
 ('East West University','east-west-university','university','Dhaka'),
 ('Ahsanullah University of Science and Technology','aust','university','Dhaka'),
 ('Daffodil International University','daffodil-international-university','university','Dhaka'),
 ('Dhaka College','dhaka-college','college','Dhaka'),
 ('Notre Dame College','notre-dame-college','college','Dhaka')
on conflict do nothing;

insert into public.departments (name, slug) values
 ('Computer Science and Engineering','cse'),('Electrical and Electronic Engineering','eee'),('Mechanical Engineering','me'),
 ('Civil Engineering','civil'),('Textile Engineering','textile'),('Chemical Engineering','chemical-engineering'),
 ('Physics','physics'),('Chemistry','chemistry'),('Mathematics','mathematics'),('Statistics','statistics'),
 ('Pharmacy','pharmacy'),('Biochemistry and Molecular Biology','biochemistry'),('Business Administration','business'),
 ('Economics','economics'),('English','english'),('Bangla','bangla'),('Law','law'),('Public Health','public-health'),
 ('Architecture','architecture'),('Agriculture','agriculture'),('Social Sciences','social-sciences'),('General / Other','general')
on conflict do nothing;

insert into public.subjects (name, slug, description) values
 ('Computer Science','computer-science','Programming, algorithms, databases, networks and systems.'),
 ('Electrical Engineering','electrical-engineering','Circuits, electronics, signals, power and control.'),
 ('Mechanical Engineering','mechanical-engineering','Mechanics, thermodynamics, materials and machines.'),
 ('Civil Engineering','civil-engineering','Structures, surveying, hydraulics and transport.'),
 ('Textile Engineering','textile-engineering','Yarn, fabric, wet processing and apparel.'),
 ('Mathematics','mathematics','Calculus, algebra, differential equations and more.'),
 ('Statistics','statistics','Probability, inference and data analysis.'),
 ('Physics','physics','Mechanics, electromagnetism, optics and modern physics.'),
 ('Chemistry','chemistry','Organic, inorganic, physical and analytical chemistry.'),
 ('Biology','biology','Cell biology, genetics, physiology and ecology.'),
 ('Pharmacy','pharmacy','Pharmaceutics, pharmacology and medicinal chemistry.'),
 ('Business Studies','business-studies','Accounting, finance, marketing and management.'),
 ('Economics','economics','Micro, macro, econometrics and development.'),
 ('English','english','Literature, linguistics and academic writing.'),
 ('Bangla','bangla','Language and literature.'),
 ('Law','law','Constitutional, civil, criminal and international law.'),
 ('Public Health','public-health','Epidemiology, nutrition and health systems.'),
 ('Social Sciences','social-sciences','Sociology, political science, history and anthropology.')
on conflict do nothing;
