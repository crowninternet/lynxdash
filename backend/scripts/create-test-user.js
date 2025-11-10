import User from '../src/models/User.js';
import Category from '../src/models/Category.js';
import Bookmark from '../src/models/Bookmark.js';

const createTestUser = () => {
  try {
    const username = 'testuser';
    const email = 'info@crowninternet.com';
    const password = 'TestUser123!@#';

    // Check if user already exists
    const existingUser = User.findByUsername(username);
    if (existingUser) {
      console.log(`User "${username}" already exists. Updating email if needed...`);
      const user = existingUser;
      
      // Update email if different
      if (user.email !== email) {
        User.update(user.id, { email });
        console.log(`Updated email to ${email}`);
      }
      
      // Create bookmarks for existing user
      createBookmarksForUser(user.id);
      return;
    }

    // Check if email already exists
    const existingEmail = User.findByEmail(email);
    if (existingEmail) {
      console.log(`Email "${email}" already exists. Using existing user...`);
      createBookmarksForUser(existingEmail.id);
      return;
    }

    // Create new user
    console.log(`Creating test user: ${username} (${email})`);
    const user = User.create(username, email, password, false);
    console.log(`✅ User created successfully!`);
    console.log(`   Username: ${user.username}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Password: ${password}`);
    console.log(`   User ID: ${user.id}`);

    // Create bookmarks for the user
    createBookmarksForUser(user.id);

    console.log('\n✅ Test user setup complete!');
    console.log(`\nYou can now log in with:`);
    console.log(`   Username: ${username}`);
    console.log(`   Password: ${password}`);
    console.log(`\nTo test suspension:`);
    console.log(`   1. Log in as admin`);
    console.log(`   2. Go to User Management`);
    console.log(`   3. Click "Suspend" on the testuser account`);
    console.log(`   4. Try logging in as testuser - you should see the suspension screen`);

  } catch (error) {
    console.error('Error creating test user:', error);
    process.exit(1);
  }
};

const createBookmarksForUser = (userId) => {
  try {
    // Get or create a default category
    const allCategories = Category.findAllByUserId(userId);
    let category = allCategories.find(c => c.name === 'General');
    
    if (!category) {
      category = Category.create(userId, 'General', '#3B82F6', 'Bars3Icon');
      console.log(`✅ Created category: General`);
    }

    // Sample bookmarks
    const bookmarks = [
      {
        title: 'Google',
        url: 'https://www.google.com',
        description: 'Search engine',
        icon_url: 'MagnifyingGlassIcon'
      },
      {
        title: 'GitHub',
        url: 'https://github.com',
        description: 'Code repository',
        icon_url: 'CodeBracketIcon'
      },
      {
        title: 'Stack Overflow',
        url: 'https://stackoverflow.com',
        description: 'Programming Q&A',
        icon_url: 'QuestionMarkCircleIcon'
      },
      {
        title: 'MDN Web Docs',
        url: 'https://developer.mozilla.org',
        description: 'Web development documentation',
        icon_url: 'DocumentTextIcon'
      },
      {
        title: 'YouTube',
        url: 'https://www.youtube.com',
        description: 'Video platform',
        icon_url: 'PlayIcon'
      },
      {
        title: 'Reddit',
        url: 'https://www.reddit.com',
        description: 'Social news platform',
        icon_url: 'ChatBubbleLeftRightIcon'
      },
      {
        title: 'Twitter',
        url: 'https://twitter.com',
        description: 'Social media',
        icon_url: 'ChatBubbleOvalLeftIcon'
      },
      {
        title: 'Wikipedia',
        url: 'https://www.wikipedia.org',
        description: 'Online encyclopedia',
        icon_url: 'BookOpenIcon'
      }
    ];

    // Check existing bookmarks
    const existingBookmarks = Bookmark.findAllByUserId(userId);
    console.log(`\nFound ${existingBookmarks.length} existing bookmarks for user ${userId}`);

    // Create bookmarks
    let created = 0;
    let skipped = 0;
    
    for (const bookmark of bookmarks) {
      // Check if bookmark already exists (by URL)
      const existing = existingBookmarks.find(b => b.url === bookmark.url);
      if (existing) {
        skipped++;
        continue;
      }

      Bookmark.create(
        userId,
        category.id,
        bookmark.title,
        bookmark.url,
        bookmark.icon_url,
        bookmark.description
      );
      created++;
    }

    if (created > 0) {
      console.log(`✅ Created ${created} new bookmarks`);
    }
    if (skipped > 0) {
      console.log(`⏭️  Skipped ${skipped} bookmarks (already exist)`);
    }

    // Create a second category with more bookmarks
    let techCategory = allCategories.find(c => c.name === 'Technology');
    if (!techCategory) {
      techCategory = Category.create(userId, 'Technology', '#10B981', 'CpuChipIcon');
      console.log(`✅ Created category: Technology`);

      const techBookmarks = [
        {
          title: 'React',
          url: 'https://react.dev',
          description: 'React documentation',
          icon_url: 'CodeBracketSquareIcon'
        },
        {
          title: 'Node.js',
          url: 'https://nodejs.org',
          description: 'Node.js runtime',
          icon_url: 'ServerIcon'
        },
        {
          title: 'Vite',
          url: 'https://vitejs.dev',
          description: 'Build tool',
          icon_url: 'BoltIcon'
        }
      ];

      for (const bookmark of techBookmarks) {
        const existing = existingBookmarks.find(b => b.url === bookmark.url);
        if (!existing) {
          Bookmark.create(
            userId,
            techCategory.id,
            bookmark.title,
            bookmark.url,
            bookmark.icon_url,
            bookmark.description
          );
          created++;
        }
      }
    }

    console.log(`\n✅ Total bookmarks for user: ${Bookmark.findAllByUserId(userId).length}`);

  } catch (error) {
    console.error('Error creating bookmarks:', error);
    throw error;
  }
};

createTestUser();

