// How much to turn each game up or down, by ROM, so they all sound equally loud. Written by scripts/volume.ts.
export const volume: Record<string, number> = {
  '6d4f10a8b10e10dbe624cb23cf03b88bb8252973': 1.85, // A Link to the Past
  'd64736a69fca430fc6a84a60335add0c765feb71': 1.16, // ACME All-Stars
  'aeedb733c7bcd5fb933eb998d9fb3c960335bb4f': 1.26, // Aero Fighters
  'd21c085b8429edc2c5092cd74ef3c36d01bf987f': 0.98, // Aladdin
  '38945360d824d2fb9535b4fd7f25b9aa9b32f019': 0.82, // Altered Beast
  'ec29aec7848dbcea6678adb4b31deba0a6ecf1e2': 1.67, // Arcade Classics
  '6b08e8fa5c17aa3b435bf611aae7db0abb0a878e': 1.86, // Arkanoid
  '3041c5c2a88449cf358a57d019930849575f8f6d': 0.77, // Battletoads in Battlemaniacs
  '3ea3d8b7cf36eba21a9b180a80b645ee0e221bc0': 0.54, // Biker Mice from Mars: Versus
  '43b8da73ee83c82b3a70092503f26c73e2333eee': 1.2, // Bust-A-Move
  '04bf92b242ba965c453b6eb13d522afb7db7996b': 1.22, // Buster Busts Loose
  '9c28b15e170a1975acf0953ff66185a3c5c988ac': 1.37, // Captain Commando
  '4ac3687634a5acc55ac7f156c6de9749158713e4': 1.31, // Castle of Illusion
  '265886e3f665adf2507e7b2f08b6b2ed9d0018b2': 0.61, // Contra III
  '4b04d7f6fc731275d9fcf3b7566674d4987c2154': 1.54, // Dashin' Desperadoes
  'cd606e77ab2034438e06891cd2d067dad69b4d1a': 2.07, // Donkey Kong Country
  '69d0f91bfd05837b44023e33a6699aa28fca19cb': 2.06, // Donkey Kong Country 2
  'd737e90d91dba8620fd5c2985eb6ff2cda7f23f9': 1.15, // Donkey Kong Country 3
  'e843decdff262791b1237f1545f5b17c56712d5f': 0.8, // Dynamite Headdy
  '3b666f44ea7574caafb9d64cd4d4c74dd3f81a61': 0.79, // Earthworm Jim
  'e4446c9f9c541a0d698e00ecbbb553df165a34f6': 0.58, // Earthworm Jim 2
  'd3efd32b68f1fe37a82db9d9929b7ca7cc1a3af4': 0.8, // F-Zero
  '462ce5dc82a5411a3698904ea9bab993850a2175': 1.29, // Final Fight 2
  '09d542fbb06dcafec26602bdc626bcdaf56b23cb': 0.45, // Final Fight 3
  '67646b258d892d7ecbc660a01d4d19d525971801': 0.53, // Final Fight Guy
  '564e51f6b7fe5281f281d5fcb66767ab83ecf7b9': 0.95, // Golden Axe
  '31f12a21af018cdf88b3f2170af5389b84fba7e7': 0.59, // Golden Axe II
  'cd9ecc1df4e01d69af9bebcf45bbd944f1b17f9f': 1.16, // Golden Axe III
  '7e62203a4198e9404eb7b076802c09786e5a63f4': 0.93, // Gradius III
  '7721e302555f16e3242ad4a47ed87a1de1882122': 0.73, // Gunstar Heroes
  'be48f2193ad088b6ea395caeb2d03fa190480418': 1.15, // Joe & Mac
  'cca1e67fa230bf4f60154f5ea55d06568229dc5d': 1.25, // Kirby Super Star
  'dd0b603b51e9b8d78af67696e0e0ea8f0ab9ccf8': 0.95, // Knights of the Round
  '0d64ef4149b71d13d287122f58eca9c580fa7d0f': 0.73, // Magic Sword
  'aa6b60103fa92bc95fcc824bf1675e411627c8d3': 1.26, // Mean Bean Machine
  '01f76e2f719bdae5f21ff0e5a1ac1262c2def279': 0.71, // Mega Bomberman
  'c65216760ba99178100a10d98457cf11496c2097': 1.3, // Mega Man X
  'cb5fb33212592809639b37c2babd72a7953fa102': 0.96, // Micro Machines 2
  '58e4e1259a86faaadbc982176e569cb2038dbac5': 0.74, // Mortal Kombat 3
  '34cf15e802feafda7ed224b69e1f9f2ca692857a': 0.31, // Mr. Do!
  '5cf53b3706560e9b3b3ffb2ea688b7ff95475969': 2.37, // Ms. Pac-Man
  '1405efa8183ff65b645f8453dcb40b6cad5ddc07': 1.25, // NBA Jam
  'dc9e458d9463877802d4440141186bcafea0eba2': 0.52, // Paperboy 2
  'c561db29eb48e814549aa6e967fde7de32e3f922': 1.97, // Parodius
  'db9d670b6d1915c9f2b26d369b831b1023b33270': 1.07, // Pocky & Rocky
  '04919a4deb715c417acab5e2cc6a4a27d7eccc37': 2.18, // Pop'n TwinBee
  '82fbe365bc96fe3f03c3eb12e1620910b15f01f9': 1.36, // Power Rangers
  '1d15ff596dd4f3b2c1212a2e0c6e2b72f62c001e': 0.83, // Ristar
  '66d864dd07f8eae86cf4e1f60f176b405a2ddbe9': 0.84, // Rock n' Roll Racing
  '49634bb09c38fa03549577f977e6afb6cebaac48': 0.88, // Rocket Knight Adventures
  '27caf554f48d2e3c9c6745f32dbff231eca66744': 1.32, // Snow Bros
  '88d6499d874dcb5721ff58d76fe1b9af811192e3': 0.76, // Sonic & Knuckles
  '89957568386a5023d198ac2251ded9dfb2ab65e7': 0.79, // Sonic 3D Blast
  '35f07d2fa80ce6f7d11c0cf2e41c768b3e94caf7': 1.67, // Sonic Blast Man II
  '24bf6342b98c09775089c9f39cfb2f6fbe7806f7': 0.67, // Sonic Spinball
  '6ddb7de1e17e7f6cdb88927bd906352030daa194': 0.81, // Sonic the Hedgehog
  '9e1834a8b1fcffdbba206ce0d0c963c7ad52e463': 0.72, // Sonic the Hedgehog 2
  '75e9c4705259d84112b3e697a6c00a0813d47d71': 0.66, // Sonic the Hedgehog 3
  '7ddcb96e0d9fea94d9370635262ac7c28da85214': 0.93, // Street Fighter II
  '5f7cccebdee92131fa25ec8bb853a35807cd2e8b': 0.48, // Street Racer
  '8d084a52092e1f7def5afb70721f7611cea38c70': 0.68, // Streets of Rage 2
  '4ac56c5e8b76db460add4d958fd77899f391a566': 0.74, // Sunset Riders
  '5b99127cb3c60c5ebce11d9b91bd09914ebc53f2': 0.87, // Super Bomberman
  '14e4d0b3d00fd04f996eea86daa485a35e501853': 1.06, // Super Bomberman 2
  'ea228ed04f101dfaf5d865d2aeb839bd509bd3ca': 1.47, // Super Buster Bros.
  '684c1dfaff8e5999422c24d48054d96bb12da2f4': 1.47, // Super Castlevania IV
  'd962fe88bd6d1bba78386c4f42ec4fd183d8da9b': 1, // Super Chase H.Q.
  '5dcaee58ba92e620055e1cee7f1c84da4e22a61a': 1, // Super Double Dragon
  '82bf21e0ba427bcc9c6390bf028dfd76de3c94d3': 1.35, // Super Empire Strikes Back
  'd245e41a2b590f7d63666b0772cbddfb26f254a2': 2.03, // Super Mario Bros.
  '47e103d8398cf5b7cbb42b95df3a3c270691163b': 1.35, // Super Mario Kart
  '4a89c391b8eedf50ba3a03500044ab46f0fd7f8f': 0.49, // Super Ninja Boy
  '1784c53c1b60047337109a5a9bf6a638d77b4219': 0.32, // Super Off Road
  '3604c855790f37db567e9b425252625045f86697': 1.6, // Super Punch-Out!!
  '44b0a3b66756b04ebc5753f78613feadb85d6b74': 1.32, // Super R-Type
  '0459f7c61f152fa0afa98d96ef9fbe4964641f34': 0.61, // Super Smash TV
  '2dc56eab3e70c0910ae47119d8b69f494e6000df': 1.57, // Tetris Attack
  'f440dfa689f65e782a150c1686ab90d7e5cc6355': 1.02, // The Hyperstone Heist
  '792355fb2ce50496b84760e3833662ca1c63cfc5': 1.36, // The King of Dragons
  'e5319132495fd34d03f141962d9d6e3d76fe7b02': 1.56, // The Lion King
  '18b946459af12a8d35914a5bfb62ac4cf21f9266': 1, // The Ninja Warriors
  '8443eb248f64511add665f200ea6fb802101039e': 1.05, // Tiny Toon Wacky Sports
  '0ea0da09183eb01d030515beeb40c1427c6e1f07': 0.72, // ToeJam & Earl 2: Team
  '8ac5dab79b319deb525de73f9a51877df7a7ed9f': 0.3, // Top Gear 2
  '4f8fc0f45023e0339e501054b253c33f479a001a': 0.88, // Turtles in Time
  'cb249cf7301bdd985e6fe4bc4c942bf4f86d7d83': 0.52, // Uniracers
  '57a64d08028b539dc236a693d383f2e1269a5dd4': 0.92, // Vectorman
  '5dfed05ffbdf6565cbfc56becc0a2d432f1a027a': 1.39, // We're Back!
  '1ecf28d5f3d2e84e3cc58ed621cb0fc0dd9d70d0': 0.88, // Wild Guns
  'adb0a2edebb6f978c3217075a2f29003a8b025c6': 1.72, // World of Illusion
  '1be79496d7a38b293d6a5d9fba0e16f3cb37d5ff': 1.02, // Zombies Ate My Neighbors
};
