import 'dotenv/config';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Report from '../models/Report.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import ContactMessage from '../models/ContactMessage.js';

const seedDatabase = async () => {
  try {
    await connectDB();

    await Promise.all([
      User.deleteMany({}),
      Product.deleteMany({}),
      Report.deleteMany({}),
      Cart.deleteMany({}),
      Order.deleteMany({}),
      Notification.deleteMany({}),
      ContactMessage.deleteMany({}),
    ]);

    const demoUsers = await User.create([
      {
        name: 'Aarav Sharma',
        email: 'aarav@lostlink.edu',
        password: 'password123',
        phone: '+91 98765 43210',
        role: 'member',
        isActive: true,
        campusLocation: 'North Academic Block, Bengaluru',
        department: 'Computer Science & Engineering',
        bio: '3rd-year B.Tech student helping classmates recover misplaced electronics and lab gear.',
      },
      {
        name: 'Ananya Iyer',
        email: 'ananya@lostlink.edu',
        password: 'password123',
        phone: '+91 98111 22334',
        role: 'member',
        isActive: true,
        campusLocation: 'Central Library Wing, Bengaluru',
        department: 'Electronics & Communication',
        bio: 'Library volunteer and campus sustainability coordinator.',
      },
      {
        name: 'Campus Admin',
        email: 'admin@lostlink.edu',
        password: 'admin123',
        phone: '+91 99000 11223',
        role: 'admin',
        isActive: true,
        campusLocation: 'Student Affairs & LostLink Desk',
        department: 'Student Affairs Office',
        bio: 'Official LostLink campus administrator overseeing report verification and recovery handoffs.',
      },
    ]);

    const [aarav, ananya, campusAdmin] = demoUsers;

    const products = await Product.insertMany([
      {
        title: 'Casio fx-991CW ClassWiz Scientific Calculator',
        description:
          'Authentic Casio ClassWiz scientific calculator with protective slide cover and natural textbook display. Ideal for B.Tech, GATE & semester exams.',
        category: 'Electronics',
        price: 1299,
        condition: 'Like New',
        stock: 4,
        image: '/images/products/calculator.jpg',
        location: 'Academic Block B, Ground Floor',
        seller: aarav._id,
      },
      {
        title: 'Classmate Pulse Spiral Notebook Pack (Set of 4)',
        description:
          'Pack of 4 A4 single-line ruled spiral notebooks (300 pages each) with crisp 70 GSM smooth paper and sturdy matte covers.',
        category: 'Stationery',
        price: 349,
        condition: 'New',
        stock: 12,
        image: '/images/products/notebooks.jpg',
        location: 'Student Union Stationery Desk',
        seller: ananya._id,
      },
      {
        title: 'Data Structures & Algorithms Textbook (Indian Edition)',
        description:
          'Hardcover reference textbook covering Trees, Graphs, Dynamic Programming & Complexity Analysis. Clean pages with zero markings.',
        category: 'Books',
        price: 799,
        condition: 'Good',
        stock: 3,
        image: '/images/products/textbook.jpg',
        location: 'CS Department Reading Room',
        seller: aarav._id,
      },
      {
        title: 'Wildcraft Wiki 32L Laptop Backpack — Charcoal Black',
        description:
          'Water-resistant 32-litre college backpack with padded 15.6" laptop sleeve, dual bottle pockets, and reinforced shoulder straps.',
        category: 'Bags',
        price: 1499,
        condition: 'Good',
        stock: 2,
        image: '/images/products/backpack.jpg',
        location: 'Main Gate LostLink Kiosk',
        seller: ananya._id,
      },
      {
        title: 'Yonex Badminton Racket & Shuttlecock Set',
        description:
          'Lightweight graphite-shaft badminton racket with fresh grip and feather shuttlecock tube. Great for evening hostel court matches.',
        category: 'Sports Gear',
        price: 1599,
        condition: 'Like New',
        stock: 3,
        image: '/images/products/badminton.jpg',
        location: 'Sports Complex Reception',
        seller: aarav._id,
      },
      {
        title: 'Staedtler Metal Geometry & Drafting Kit',
        description:
          'Complete precision geometry box with metal compass, divider, 15 cm scale, set squares, and protractor for engineering drawing labs.',
        category: 'Stationery',
        price: 449,
        condition: 'New',
        stock: 7,
        image: '/images/products/geometry.jpg',
        location: 'Mechanical Drawing Hall',
        seller: ananya._id,
      },
      {
        title: 'Logitech M235 Wireless Optical Mouse',
        description:
          'Compact matte-black wireless optical mouse with nano USB receiver and 12-month battery life.',
        category: 'Electronics',
        price: 599,
        condition: 'Like New',
        stock: 5,
        image: '/images/products/mouse.jpg',
        location: 'CS Lab Block 1',
        seller: aarav._id,
      },
      {
        title: 'Clean Code: Software Engineering Handbook',
        description:
          'Hardcover programming & software craftsmanship reference book in crisp condition.',
        category: 'Books',
        price: 699,
        condition: 'Good',
        stock: 2,
        image: '/images/products/cleancode.jpg',
        location: 'Central Library Swap Shelf',
        seller: ananya._id,
      },
      {
        title: 'boAt Rockerz 450 Wireless Bluetooth Headphones',
        description:
          'Matte black over-ear wireless headphones with 40mm dynamic drivers, 15-hour playback, and soft padded earcups.',
        category: 'Electronics',
        price: 1499,
        condition: 'Like New',
        stock: 3,
        image: '/images/products/headphones.jpg',
        location: 'Hostel Block C Common Room',
        seller: aarav._id,
      },
      {
        title: 'Milton Thermosteel Flip Lid Bottle (1000 ml)',
        description:
          'Double-walled vacuum insulated 304-grade stainless steel flask. Keeps water cold or tea hot for up to 24 hours.',
        category: 'Accessories',
        price: 899,
        condition: 'New',
        stock: 6,
        image: '/images/products/bottle.jpg',
        location: 'Sports Complex Reception',
        seller: ananya._id,
      },
      {
        title: 'Campus Cotton Fleece Zip Hoodie — Navy Blue (Size M)',
        description:
          'Heavyweight 320 GSM combed cotton winter zip hoodie, freshly dry-cleaned from unclaimed hostel locker clearance.',
        category: 'Clothing',
        price: 749,
        condition: 'Unclaimed Recovery',
        stock: 2,
        image: '/images/products/hoodie.jpg',
        location: 'Hostel Block A Store',
        seller: ananya._id,
      },
      {
        title: 'Portronics Braided 4-Port USB-C Hub & Card Reader',
        description:
          'Aluminum USB-C adapter with HDMI, USB 3.0, and SD/microSD reader for MacBook and thin ultrabooks.',
        category: 'Accessories',
        price: 649,
        condition: 'New',
        stock: 5,
        image: '/images/products/usbhub.jpg',
        location: 'Design Studio Block',
        seller: aarav._id,
      },
    ]);

    const seededReports = await Report.insertMany([
      {
        type: 'lost',
        title: 'boAt Rockerz Wireless Headphones in Black Pouch',
        description:
          'Left near the 2nd floor silent reading tables at Central Library after evening lab prep.',
        category: 'Electronics',
        location: 'Central Library, 2nd Floor',
        dateOccurred: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        image: '/images/products/headphones.jpg',
        status: 'open',
        reward: 500,
        identifyingDetails: 'Small scuff mark on the left hinge and a braided Type-C cable inside.',
        contactPreference: 'platform',
        reporter: aarav._id,
      },
      {
        type: 'lost',
        title: 'Blue Leather Cardholder & Brass Dorm Key',
        description:
          'Misplaced near the Student Mess Courtyard benches during lunch break around 1:30 PM.',
        category: 'ID & Keys',
        location: 'Student Mess Courtyard',
        dateOccurred: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        image: '/images/products/wallet.jpg',
        status: 'open',
        reward: 300,
        identifyingDetails: 'Contains student transit metro card and hostel room key #204.',
        contactPreference: 'email',
        reporter: ananya._id,
      },
      {
        type: 'found',
        title: 'Milton Thermosteel 1L Silver Water Bottle',
        description:
          'Found sitting outside Auditorium Hall 3 after the afternoon seminar. Deposited at the security desk.',
        category: 'Accessories',
        location: 'Main Auditorium Hall 3',
        dateOccurred: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        image: '/images/products/bottle.jpg',
        status: 'open',
        identifyingDetails: 'Has a small college fest sticker near the bottom rim—describe to claim.',
        contactPreference: 'platform',
        reporter: ananya._id,
      },
      {
        type: 'found',
        title: 'Spiral Physics Lab Manual & Pen Pouch',
        description:
          'Found on Desk 18 in Physics Lab 202 after the afternoon section. Safe with department office.',
        category: 'Stationery',
        location: 'Physics Lab 202',
        dateOccurred: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        image: '/images/products/labmanual.jpg',
        status: 'claimed',
        identifyingDetails: 'Initials written on the inside front cover.',
        contactPreference: 'platform',
        reporter: aarav._id,
        claims: [
          {
            claimant: ananya._id,
            note: 'My initials A.I. are written in blue ink inside the front cover.',
            status: 'pending',
          },
        ],
      },
      {
        type: 'lost',
        title: 'Casio fx-991CW Scientific Calculator in Gray Case',
        description:
          'Left behind after the morning Engineering Mathematics exam in Lecture Hall 4.',
        category: 'Electronics',
        location: 'Lecture Hall 4, Academic Block A',
        dateOccurred: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
        image: '/images/products/calculator.jpg',
        status: 'recovered',
        reward: 250,
        identifyingDetails: 'Name tag on back battery cover.',
        contactPreference: 'platform',
        reporter: aarav._id,
        recoveredBy: ananya._id,
        recoveredAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        recoveryNote: 'Returned in person at the Student Affairs LostLink Desk.',
        claims: [
          {
            claimant: ananya._id,
            note: 'Found on row 3 seat 12 and handed over at Student Affairs Desk.',
            status: 'approved',
          },
        ],
      },
      {
        type: 'found',
        title: 'Wildcraft 32L Charcoal Backpack with Lab Coat',
        description:
          'Found near the Main Gate shuttle stand around 5:15 PM. Kept safely at the LostLink security counter.',
        category: 'Bags',
        location: 'Main Gate Shuttle Stand',
        dateOccurred: new Date(Date.now() - 12 * 60 * 60 * 1000),
        image: '/images/products/backpack.jpg',
        status: 'open',
        identifyingDetails: 'Contains a chemistry lab coat and a blue keychain tag.',
        contactPreference: 'platform',
        reporter: campusAdmin._id,
      },
    ]);

    await ContactMessage.insertMany([
      {
        report: seededReports[0]._id,
        sender: ananya._id,
        recipient: aarav._id,
        subject: 'Possible match near Library Desk 14',
        message:
          'Hi Aarav, I saw a black headphone pouch handed over to the 2nd-floor librarian at 6 PM. Check with the desk!',
      },
      {
        report: seededReports[2]._id,
        sender: aarav._id,
        recipient: ananya._id,
        subject: 'Checking sticker details on the silver bottle',
        message:
          'Hi Ananya, could it have an IEEE TechFest 2025 sticker near the bottom rim?',
        reply: 'Yes! You can collect it from the Main Auditorium security desk.',
        repliedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
        status: 'replied',
      },
    ]);

    await Notification.insertMany([
      {
        recipient: aarav._id,
        title: 'New message from Ananya Iyer',
        message:
          'Regarding "boAt Rockerz Wireless Headphones in Black Pouch": Check with the 2nd-floor librarian desk.',
        type: 'message',
        relatedReport: seededReports[0]._id,
      },
      {
        recipient: aarav._id,
        title: 'New claim on "Spiral Physics Lab Manual & Pen Pouch"',
        message: 'Ananya Iyer submitted a verification claim.',
        type: 'claim',
        relatedReport: seededReports[3]._id,
      },
      {
        recipient: aarav._id,
        title: 'Welcome to LostLink',
        message: 'Your lost item report is active and visible across campus search.',
        type: 'status_update',
        relatedReport: seededReports[0]._id,
        isRead: true,
      },
      {
        recipient: ananya._id,
        title: 'Claim approved for "Casio fx-991CW Scientific Calculator in Gray Case"',
        message: 'Your verification claim was approved and the item is marked recovered.',
        type: 'status_update',
        relatedReport: seededReports[4]._id,
      },
    ]);

    console.log(
      `Seeded ${demoUsers.length} users, ${products.length} Indian products, and ${seededReports.length} lost/found reports.`
    );
    console.log('Member login -> aarav@lostlink.edu / password123');
    console.log('Admin login  -> admin@lostlink.edu / admin123');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedDatabase();
