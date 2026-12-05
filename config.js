// ─────────────────────────────────────────────────────────────
//  Your atlas settings. Edit this file to make the atlas your own:
//  rename it, recolour the systems, change presets, or add notes.
// ─────────────────────────────────────────────────────────────

export const ATLAS_NAME = 'Somatlas';
export const ATLAS_TAGLINE = 'Take the body apart, one structure at a time.';

// Colours are tuned for the dark studio background.
export const SYSTEMS = [
  { id: 'skeletal',      name: 'Skeleton',          color: '#ebe2cc', about: 'Bones form the supporting framework of the body, protect the organs and anchor the muscles. Bone marrow also makes blood cells and stores minerals.' },
  { id: 'muscular',      name: 'Muscles',           color: '#c25a4f', about: 'Skeletal muscles move the body by pulling on bones through their tendons. They also hold posture and produce body heat.' },
  { id: 'cardiac',       name: 'Heart',             color: '#e0675c', about: 'The heart is a four-chambered muscular pump. Its valves keep blood moving one way through the lungs and the rest of the body.' },
  { id: 'arterial',      name: 'Arteries',          color: '#e5463b', about: 'Arteries carry blood away from the heart, under pressure, to every tissue — or, in the pulmonary circuit, to the lungs.' },
  { id: 'venous',        name: 'Veins',             color: '#5a8ad0', about: 'Veins return blood to the heart. Valves inside many of them stop blood from flowing backwards.' },
  { id: 'nervous',       name: 'Nervous system',    color: '#f2c85b', about: 'The brain, spinal cord and nerves carry and process signals for sensation, movement, thought and automatic body control.' },
  { id: 'sensory',       name: 'Sense organs',      color: '#8ed3e0', about: 'Specialised organs for sight, hearing and balance turn light, sound and motion into nerve signals.' },
  { id: 'respiratory',   name: 'Respiratory',       color: '#eaa0ad', about: 'Airways lead air to the lungs, where oxygen enters the blood and carbon dioxide leaves it.' },
  { id: 'digestive',     name: 'Digestive',         color: '#d89f6c', about: 'The digestive tract breaks food down, absorbs nutrients and water, and moves the rest along. The liver and pancreas add bile and enzymes.' },
  { id: 'urinary',       name: 'Urinary',           color: '#cf8a5b', about: 'The kidneys filter the blood and balance its water and salts. Urine flows down the ureters to the bladder.' },
  { id: 'lymphatic',     name: 'Lymphatic',         color: '#93c483', about: 'Lymphatic vessels return excess tissue fluid to the blood. Lymphoid organs such as the spleen help the immune system.' },
  { id: 'endocrine',     name: 'Endocrine',         color: '#c895d6', about: 'Endocrine glands release hormones into the blood to coordinate growth, metabolism, stress responses and reproduction.' },
  { id: 'reproductive',  name: 'Reproductive',      color: '#dcaaa2', about: 'The male reproductive organs shown here make, store and carry sperm, and produce sex hormones.' },
  { id: 'connective',    name: 'Connective tissue', color: '#a8cbc1', about: 'Cartilage, ligaments and other connective tissues join, cushion and separate structures and stabilise joints.' },
  { id: 'integumentary', name: 'Skin',              color: '#dbbb9c', about: 'The body surface gives an outer outline. Skin is a protective barrier that also senses touch and helps control temperature.' },
];

// Systems shown when the atlas first opens (skin is off so you see inside).
export const DEFAULT_VISIBLE = SYSTEMS.map(s => s.id).filter(id => id !== 'integumentary');

// One-click layer presets.
export const PRESETS = [
  { name: 'Everything', systems: DEFAULT_VISIBLE },
  { name: 'Skeleton', systems: ['skeletal'] },
  { name: 'Organs', systems: ['cardiac', 'respiratory', 'digestive', 'urinary', 'endocrine', 'reproductive', 'lymphatic'] },
  { name: 'Circulation', systems: ['cardiac', 'arterial', 'venous'] },
  { name: 'Brain & nerves', systems: ['nervous', 'sensory'] },
  { name: 'Muscles', systems: ['muscular', 'skeletal'] },
];

// Quick picks shown in search before you type anything.
export const FEATURED = ['heart', 'brain', 'liver', 'left lung', 'stomach', 'small intestine', 'kidney', 'skull', 'vertebral column', 'femur', 'pancreas', 'spleen'];

// Your own notes on structures. Keys are structure names (lower case) exactly
// as they appear in search. Anything without a note shows its system summary.
export const NOTES = {
  'heart': 'A fist-sized muscular pump behind the sternum. The right side sends blood to the lungs; the left side pushes it out to the whole body, about 100,000 beats a day.',
  'brain': 'The control centre of the nervous system. Its regions handle perception, movement, memory, language and emotion, and it uses roughly a fifth of the body\'s energy at rest.',
  'cerebellum': 'Tucked under the back of the brain, the cerebellum fine-tunes movement, balance and timing.',
  'spinal cord': 'A cable of nerve tissue running inside the vertebral column. It carries signals between brain and body and handles fast reflexes on its own.',
  'liver': 'The largest internal organ, under the right side of the diaphragm. It processes nutrients, makes bile, stores glycogen and clears many drugs and toxins.',
  'gallbladder': 'A small pouch under the liver that stores and concentrates bile, then squeezes it into the duodenum after a fatty meal.',
  'stomach': 'A muscular J-shaped bag that churns food with acid and enzymes, then lets it into the duodenum a little at a time.',
  'esophagus': 'The muscular tube from throat to stomach. Waves of contraction push each swallow downward, even upside down.',
  'small intestine': 'About six metres of coiled tube where most digestion and nutrient absorption happens, helped by millions of tiny villi.',
  'duodenum': 'The first part of the small intestine, where bile and pancreatic juice join the food leaving the stomach.',
  'large intestine': 'The final stretch of gut. It absorbs water and salts and is home to trillions of helpful bacteria.',
  'appendix': 'A small finger-like tube off the large intestine, with lymphoid tissue that may help the gut\'s immune defences.',
  'rectum': 'The last part of the large intestine, which stores waste until it is passed.',
  'pancreas': 'A gland behind the stomach with two jobs: digestive enzymes for the gut, and hormones such as insulin and glucagon for blood sugar.',
  'spleen': 'A fist-sized organ in the upper left abdomen that filters blood, recycles old red cells and helps fight infection.',
  'left lung': 'The left lung has two lobes and a notch that makes room for the heart.',
  'right lung': 'The right lung has three lobes and is a little larger than the left.',
  'trachea': 'The windpipe, held open by C-shaped rings of cartilage, carries air from the larynx to the two main bronchi.',
  'diaphragm': 'A dome of muscle under the lungs. When it contracts and flattens, the chest expands and air is drawn in.',
  'kidney': 'Two bean-shaped filters at the back of the abdomen. Together they filter about 180 litres of blood plasma a day, returning most of it.',
  'left kidney': 'The left kidney sits slightly higher than the right one.',
  'right kidney': 'The right kidney sits slightly lower than the left because the liver is above it.',
  'urinary bladder': 'A stretchy muscular reservoir in the pelvis that stores urine arriving from the kidneys.',
  'adrenal gland': 'Small glands on top of each kidney. They release adrenaline in a fright and cortisol during stress.',
  'pituitary gland': 'A pea-sized gland under the brain, often called the master gland, whose hormones steer many other glands.',
  'prostate': 'A walnut-sized gland below the bladder that adds fluid to semen.',
  'testis': 'The testes make sperm and the hormone testosterone.',
  'aorta': 'The body\'s largest artery. It arches up out of the heart and runs down through the chest and abdomen, branching to every region.',
  'superior vena cava': 'The large vein that brings blood from the head, neck and arms back to the right atrium.',
  'inferior vena cava': 'The large vein that brings blood from the legs and abdomen back to the heart.',
  'left ventricle': 'The heart\'s strongest chamber. Its thick wall pumps blood into the aorta and around the body.',
  'right atrium': 'The chamber that receives blood returning from the body. It holds the heart\'s natural pacemaker.',
  'skull': 'The bones of the head. They enclose the brain, hold the eyes and form the face and jaws.',
  'mandible': 'The lower jaw — the only bone of the skull that moves freely.',
  'tooth': 'Adults have 32 teeth: incisors to cut, canines to tear, and premolars and molars to grind.',
  'tongue': 'A muscular organ that moves food, shapes speech and carries taste buds.',
  'hyoid bone': 'A U-shaped bone in the neck that touches no other bone. It anchors the tongue and helps with swallowing.',
  'vertebral column': 'A stack of vertebrae with discs between them. It holds the body up, bends and twists, and shields the spinal cord.',
  'rib': 'Twelve pairs of ribs form a flexible cage that protects the heart and lungs and moves with every breath.',
  'sternum': 'The breastbone, where most ribs attach at the front of the chest.',
  'clavicle': 'The collarbone, a strut that holds the shoulder out from the chest.',
  'scapula': 'The shoulder blade, a flat triangle of bone that gives the arm a wide range of movement.',
  'humerus': 'The bone of the upper arm, from shoulder to elbow.',
  'radius': 'The forearm bone on the thumb side. It rotates around the ulna so the palm can turn.',
  'ulna': 'The forearm bone on the little-finger side; its tip is the point of the elbow.',
  'pelvis': 'A ring of bones that carries the weight of the upper body to the legs and protects the pelvic organs.',
  'femur': 'The thigh bone — the longest and strongest bone in the body.',
  'patella': 'The kneecap, a bone inside the thigh muscle\'s tendon that improves its leverage.',
  'tibia': 'The shin bone, which carries most of the body\'s weight below the knee.',
  'fibula': 'The thin bone beside the tibia. It anchors muscles and forms the outer ankle.',
  'gluteus maximus': 'The largest muscle in the body. It extends the hip when you stand up, climb or run.',
  'sartorius': 'The longest muscle in the body, crossing the thigh from hip to the inside of the knee.',
  'left eyeball': 'The eye focuses light onto the retina, which turns it into nerve signals for the brain.',
};
