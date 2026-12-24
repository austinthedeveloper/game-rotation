// How much to turn each game up or down, by ROM, so they all sound equally loud. Written by scripts/volume.ts.
export const volume: Record<string, number> = {
  '6d4f10a8b10e10dbe624cb23cf03b88bb8252973': 1.92, // A Link to the Past
  'd64736a69fca430fc6a84a60335add0c765feb71': 1.2, // ACME All-Stars
  'd21c085b8429edc2c5092cd74ef3c36d01bf987f': 1.02, // Aladdin
  '38945360d824d2fb9535b4fd7f25b9aa9b32f019': 0.86, // Altered Beast
  'ec29aec7848dbcea6678adb4b31deba0a6ecf1e2': 1.73, // Arcade Classics
  '43b8da73ee83c82b3a70092503f26c73e2333eee': 1.25, // Bust-A-Move
  '04bf92b242ba965c453b6eb13d522afb7db7996b': 1.22, // Buster Busts Loose
  '4ac3687634a5acc55ac7f156c6de9749158713e4': 1.36, // Castle of Illusion
  '265886e3f665adf2507e7b2f08b6b2ed9d0018b2': 0.63, // Contra III
  '4b04d7f6fc731275d9fcf3b7566674d4987c2154': 1.6, // Dashin' Desperadoes
  'cd606e77ab2034438e06891cd2d067dad69b4d1a': 2.15, // Donkey Kong Country
  '69d0f91bfd05837b44023e33a6699aa28fca19cb': 2.14, // Donkey Kong Country 2
  'd737e90d91dba8620fd5c2985eb6ff2cda7f23f9': 1.19, // Donkey Kong Country 3
  'e843decdff262791b1237f1545f5b17c56712d5f': 0.83, // Dynamite Headdy
  '3b666f44ea7574caafb9d64cd4d4c74dd3f81a61': 0.82, // Earthworm Jim
  'e4446c9f9c541a0d698e00ecbbb553df165a34f6': 0.6, // Earthworm Jim 2
  'd3efd32b68f1fe37a82db9d9929b7ca7cc1a3af4': 0.83, // F-Zero
  '67646b258d892d7ecbc660a01d4d19d525971801': 0.55, // Final Fight Guy
  '564e51f6b7fe5281f281d5fcb66767ab83ecf7b9': 0.99, // Golden Axe
  '31f12a21af018cdf88b3f2170af5389b84fba7e7': 0.61, // Golden Axe II
  'cd9ecc1df4e01d69af9bebcf45bbd944f1b17f9f': 1.21, // Golden Axe III
  '7e62203a4198e9404eb7b076802c09786e5a63f4': 0.97, // Gradius III
  '7721e302555f16e3242ad4a47ed87a1de1882122': 0.75, // Gunstar Heroes
  'be48f2193ad088b6ea395caeb2d03fa190480418': 1.19, // Joe & Mac
  'cca1e67fa230bf4f60154f5ea55d06568229dc5d': 1.29, // Kirby Super Star
  'aa6b60103fa92bc95fcc824bf1675e411627c8d3': 1.31, // Mean Bean Machine
  '01f76e2f719bdae5f21ff0e5a1ac1262c2def279': 0.73, // Mega Bomberman
  'c65216760ba99178100a10d98457cf11496c2097': 1.35, // Mega Man X
  'cb5fb33212592809639b37c2babd72a7953fa102': 1, // Micro Machines 2
  '58e4e1259a86faaadbc982176e569cb2038dbac5': 0.77, // Mortal Kombat 3
  '1405efa8183ff65b645f8453dcb40b6cad5ddc07': 1.25, // NBA Jam
  'dc9e458d9463877802d4440141186bcafea0eba2': 0.55, // Paperboy 2
  'db9d670b6d1915c9f2b26d369b831b1023b33270': 1.11, // Pocky & Rocky
  '82fbe365bc96fe3f03c3eb12e1620910b15f01f9': 1.4, // Power Rangers
  '1d15ff596dd4f3b2c1212a2e0c6e2b72f62c001e': 0.86, // Ristar
  '66d864dd07f8eae86cf4e1f60f176b405a2ddbe9': 0.88, // Rock n' Roll Racing
  '49634bb09c38fa03549577f977e6afb6cebaac48': 0.91, // Rocket Knight Adventures
  '27caf554f48d2e3c9c6745f32dbff231eca66744': 1.37, // Snow Bros
  '88d6499d874dcb5721ff58d76fe1b9af811192e3': 0.79, // Sonic & Knuckles
  '89957568386a5023d198ac2251ded9dfb2ab65e7': 0.82, // Sonic 3D Blast
  '24bf6342b98c09775089c9f39cfb2f6fbe7806f7': 0.7, // Sonic Spinball
  '6ddb7de1e17e7f6cdb88927bd906352030daa194': 0.84, // Sonic the Hedgehog
  '9e1834a8b1fcffdbba206ce0d0c963c7ad52e463': 0.74, // Sonic the Hedgehog 2
  '75e9c4705259d84112b3e697a6c00a0813d47d71': 0.69, // Sonic the Hedgehog 3
  '7ddcb96e0d9fea94d9370635262ac7c28da85214': 0.97, // Street Fighter II
  '8d084a52092e1f7def5afb70721f7611cea38c70': 0.71, // Streets of Rage 2
  '4ac56c5e8b76db460add4d958fd77899f391a566': 0.77, // Sunset Riders
  '5b99127cb3c60c5ebce11d9b91bd09914ebc53f2': 0.91, // Super Bomberman
  '14e4d0b3d00fd04f996eea86daa485a35e501853': 1.1, // Super Bomberman 2
  'ea228ed04f101dfaf5d865d2aeb839bd509bd3ca': 1.53, // Super Buster Bros.
  '684c1dfaff8e5999422c24d48054d96bb12da2f4': 1.53, // Super Castlevania IV
  '82bf21e0ba427bcc9c6390bf028dfd76de3c94d3': 1.4, // Super Empire Strikes Back
  'd245e41a2b590f7d63666b0772cbddfb26f254a2': 2.11, // Super Mario Bros.
  '47e103d8398cf5b7cbb42b95df3a3c270691163b': 1.41, // Super Mario Kart
  '4a89c391b8eedf50ba3a03500044ab46f0fd7f8f': 0.51, // Super Ninja Boy
  '1784c53c1b60047337109a5a9bf6a638d77b4219': 0.33, // Super Off Road
  '3604c855790f37db567e9b425252625045f86697': 1.6, // Super Punch-Out!!
  '44b0a3b66756b04ebc5753f78613feadb85d6b74': 1.37, // Super R-Type
  '0459f7c61f152fa0afa98d96ef9fbe4964641f34': 0.64, // Super Smash TV
  '2dc56eab3e70c0910ae47119d8b69f494e6000df': 1.63, // Tetris Attack
  'f440dfa689f65e782a150c1686ab90d7e5cc6355': 1.06, // The Hyperstone Heist
  'e5319132495fd34d03f141962d9d6e3d76fe7b02': 1.63, // The Lion King
  '8443eb248f64511add665f200ea6fb802101039e': 1.09, // Tiny Toon Wacky Sports
  '0ea0da09183eb01d030515beeb40c1427c6e1f07': 0.75, // ToeJam & Earl 2: Team
  '4f8fc0f45023e0339e501054b253c33f479a001a': 0.91, // Turtles in Time
  'cb249cf7301bdd985e6fe4bc4c942bf4f86d7d83': 0.54, // Uniracers
  '57a64d08028b539dc236a693d383f2e1269a5dd4': 0.96, // Vectorman
  '5dfed05ffbdf6565cbfc56becc0a2d432f1a027a': 1.39, // We're Back!
  '1ecf28d5f3d2e84e3cc58ed621cb0fc0dd9d70d0': 0.91, // Wild Guns
  'adb0a2edebb6f978c3217075a2f29003a8b025c6': 1.79, // World of Illusion
  '1be79496d7a38b293d6a5d9fba0e16f3cb37d5ff': 1.06, // Zombies Ate My Neighbors
};
