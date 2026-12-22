/**
 * Glossary. Each entry appears on /toolbox/glossary/ and as a pop-up wherever a lesson
 * uses <Term id="...">. Keep definitions to one or two plain sentences.
 */

export interface GlossaryEntry {
  id: string;
  term: string;
  definition: string;
  /** Where the word comes from, when that helps it stick */
  roots?: string;
  /** Lesson numbers that teach it */
  lessons?: string[];
}

export const glossary: GlossaryEntry[] = [
  {
    id: 'action-potential',
    term: 'action potential',
    definition: 'A brief, all-or-none reversal of the voltage across a neuron’s membrane that travels down the axon. Also called a spike.',
    lessons: ['2.3'],
  },
  {
    id: 'afferent',
    term: 'afferent',
    definition: 'Going towards the brain or the spinal cord. Afferent nerve fibres bring news from the senses.',
    roots: 'ad: towards; ferre: to carry. Afferent arrives.',
    lessons: ['4.3'],
  },
  {
    id: 'agonist',
    term: 'agonist',
    definition:
      'A drug that boosts the action of a neurotransmitter. In the narrow sense, one that binds to a receptor and activates it, as nicotine does at nicotinic acetylcholine receptors.',
    lessons: ['2.7'],
  },
  {
    id: 'algorithmic-level',
    term: 'Algorithmic level',
    definition: 'Marr’s second level: the steps by which a system solves its problem, and the form in which it stores the information.',
    lessons: ['3.6'],
  },
  {
    id: 'all-or-none',
    term: 'all-or-none',
    definition:
      'A stimulus that reaches threshold produces a full-sized action potential; one that falls short produces none. A stronger stimulus raises the firing rate, not the size of each spike.',
    lessons: ['2.3'],
  },
  {
    id: 'amblyopia',
    term: 'amblyopia',
    definition: 'Poor vision in one eye that comes from the brain, not from the eye, usually because the eyes did not get equal or matching input in childhood. Also called a lazy eye.',
    roots: 'Greek amblys, dull + ops, eye.',
    lessons: ['1.4'],
  },
  {
    id: 'antagonist',
    term: 'antagonist',
    definition:
      'A drug that blocks the action of a neurotransmitter. A receptor antagonist sits on the receptor without activating it, as curare does at nicotinic receptors.',
    lessons: ['2.7'],
  },
  {
    id: 'anterior',
    term: 'anterior',
    definition: 'At the front of the body or the brain. The opposite of posterior.',
    roots: 'ante: before.',
    lessons: ['4.2'],
  },
  {
    id: 'aphasia',
    term: 'Aphasia',
    definition: 'A loss of language through brain damage. The ears and the mouth still work.',
    roots: 'Greek a-, without, and phasis, speech',
    lessons: ['4.6'],
  },
  {
    id: 'arachnoid-mater',
    term: 'Arachnoid mater',
    definition: 'The middle layer of the meninges. Fine threads run from it to the pia, through a space filled with cerebrospinal fluid.',
    roots: 'Greek arachne: spider',
    lessons: ['4.4'],
  },
  {
    id: 'arcuate-fasciculus',
    term: 'Arcuate fasciculus',
    definition: 'A bundle of axons in the shape of an arch that connects the language areas of the temporal and the frontal lobe. After damage, repeating words is hard: conduction aphasia.',
    roots: 'Latin arcuatus, curved like a bow, and fasciculus, small bundle',
    lessons: ['4.6'],
  },
  {
    id: 'association-cortex',
    term: 'Association cortex',
    definition: 'All cortex that is not primary. It combines and interprets signals, stores what we know, and plans.',
    lessons: ['4.6'],
  },
  {
    id: 'astrocyte',
    term: 'astrocyte',
    definition:
      'A star-shaped glial cell of the brain and spinal cord. It links neurons to blood vessels, clears spare potassium and neurotransmitter, wraps synapses and helps clean up debris.',
    roots: 'Greek astron, star + kytos, cell.',
    lessons: ['2.1'],
  },
  {
    id: 'autonomic-nervous-system',
    term: 'autonomic nervous system',
    definition: 'The part of the peripheral nervous system that looks after the inner organs, without asking you: heart, smooth muscle and glands. It has a sympathetic and a parasympathetic division, and the enteric nervous system is often counted as a third.',
    roots: 'autos: self; nomos: law.',
    lessons: ['4.3'],
  },
  {
    id: 'autoreceptor',
    term: 'autoreceptor',
    definition:
      'A receptor on a neuron’s own terminal that detects the transmitter it has just released and usually turns further release down.',
    roots: 'auto- (self) + receptor',
    lessons: ['2.5', '2.7'],
  },
  {
    id: 'axon',
    term: 'axon',
    definition:
      'The single long extension that carries action potentials away from a neuron’s cell body to its terminal buttons. It can be shorter than a millimetre or about a metre long.',
    lessons: ['2.1', '2.4'],
  },
  {
    id: 'axon-hillock',
    term: 'axon hillock',
    definition: 'The cone-shaped region where the axon leaves the cell body; spikes usually start just beyond it.',
    roots: 'hillock: a small hill.',
    lessons: ['2.1', '2.6'],
  },
  {
    id: 'bipolar-neuron',
    term: 'bipolar neuron',
    definition: 'A neuron with one dendrite and one axon on opposite sides of the cell body, such as the smell neurons in the nose.',
    lessons: ['2.1'],
  },
  {
    id: 'blood-brain-barrier',
    term: 'Blood-brain barrier',
    definition: 'The tightly closed walls of the brain’s smallest blood vessels. They let through only small or fat-soluble molecules and those with a transporter of their own.',
    lessons: ['4.4'],
  },
  {
    id: 'brainstem',
    term: 'Brainstem',
    definition: 'Midbrain, pons and medulla together: the stalk between the spinal cord and the rest of the brain.',
    lessons: ['4.5', '4.8'],
  },
  {
    id: 'broca-area',
    term: 'Broca’s area',
    definition: 'A part of the inferior frontal gyrus, usually on the left, that is needed to produce speech and grammar. After damage, speech is slow and has few small words, but it makes sense.',
    lessons: ['4.6'],
  },
  {
    id: 'caudal',
    term: 'caudal',
    definition: 'Towards the tail, along the neuraxis. The opposite of rostral.',
    roots: 'cauda: tail.',
    lessons: ['4.2'],
  },
  {
    id: 'cellular-automaton',
    term: 'cellular automaton',
    definition: 'A set of cells that all follow the same simple rule: at every step, each cell looks at its neighbours and decides its next state. The plural is cellular automata.',
    roots: 'Greek automatos, acting by itself.',
    lessons: ['1.3'],
  },
  {
    id: 'central-nervous-system',
    term: 'central nervous system (CNS)',
    definition: 'The brain and the spinal cord: the parts of the nervous system enclosed by the skull and the spine.',
    lessons: ['2.1', '4.3'],
  },
  {
    id: 'central-sulcus',
    term: 'Central sulcus',
    definition: 'The groove between the frontal and the parietal lobe. In front of it is the primary motor cortex, behind it the primary somatosensory cortex.',
    lessons: ['4.6'],
  },
  {
    id: 'cephalization',
    term: 'cephalization',
    definition: 'The gathering of sense organs and neurons at the front end of the body during evolution: the origin of the head and the brain.',
    roots: 'Greek kephale, head.',
    lessons: ['4.1'],
  },
  {
    id: 'cerebrospinal-fluid',
    term: 'Cerebrospinal fluid (CSF)',
    definition: 'The clear fluid in the ventricles and around the brain and the spinal cord. It carries the weight of the brain, softens blows and takes waste away.',
    lessons: ['4.4'],
  },
  {
    id: 'choroid-plexus',
    term: 'Choroid plexus',
    definition: 'Tissue in the ventricles, rich in blood vessels, that makes cerebrospinal fluid from blood.',
    lessons: ['4.4'],
  },
  {
    id: 'circle-of-willis',
    term: 'Circle of Willis',
    definition: 'A ring of arteries under the brain that connects the four arteries from the neck, so that one can stand in for another.',
    roots: 'After the physician Thomas Willis (1621–1675)',
    lessons: ['4.4'],
  },
  {
    id: 'complex-cell',
    term: 'complex cell',
    definition: 'A cell in the visual cortex that responds to a bar or edge with a certain angle anywhere within an area, often best when it moves.',
    lessons: ['3.1'],
  },
  {
    id: 'computational-level',
    term: 'Computational level',
    definition: 'Marr’s first level: what a system calculates and what this is good for, without saying how.',
    lessons: ['3.6'],
  },
  {
    id: 'concentration-gradient',
    term: 'concentration gradient',
    definition:
      'A difference in how crowded a substance is between two places, such as inside and outside a cell. Diffusion pushes particles down the gradient.',
    lessons: ['2.2'],
  },
  {
    id: 'conductance',
    term: 'conductance',
    definition: 'How easily an ion can cross the membrane, set by how many of its channels are open. The opposite of resistance.',
    lessons: ['2.3'],
  },
  {
    id: 'conduction-velocity',
    term: 'conduction velocity',
    definition:
      'How fast an action potential travels along an axon, from under 1 m/s in thin bare axons to over 100 m/s in thick myelinated ones.',
    lessons: ['2.4'],
  },
  {
    id: 'connectionism',
    term: 'Connectionism',
    definition: 'The view that thinking is the work of many simple, connected units that act at the same time, and that knowledge lies in the strength of their connections.',
    lessons: ['3.6'],
  },
  {
    id: 'contralateral',
    term: 'contralateral',
    definition: 'On the opposite side of the body. The left motor cortex moves the right hand.',
    roots: 'contra: against; latus: side.',
    lessons: ['4.2'],
  },
  {
    id: 'coronal-section',
    term: 'coronal section',
    definition: 'A cut from left to right and from top to bottom, which divides the front of the brain from the back. Also called a frontal section.',
    roots: 'corona: crown.',
    lessons: ['4.2'],
  },
  {
    id: 'cranial-nerve',
    term: 'cranial nerve',
    definition: 'One of the twelve pairs of nerves that leave the brain directly and not through the spinal cord. Most of them serve the head and the neck.',
    roots: 'cranium: skull.',
    lessons: ['4.3'],
  },
  {
    id: 'critical-period',
    term: 'critical period',
    definition: 'A stretch of early life in which experience can easily and lastingly change certain connections in the brain.',
    lessons: ['1.4'],
  },
  {
    id: 'cross-section',
    term: 'cross section',
    definition: 'A cut at a right angle to the long axis, like a slice of sausage. The spinal cord is usually shown in cross section.',
    lessons: ['4.2'],
  },
  {
    id: 'dendrite',
    term: 'dendrite',
    definition:
      'A branched extension of a neuron that receives messages from other neurons at synapses and carries them towards the cell body.',
    roots: 'Greek dendron, tree.',
    lessons: ['2.1'],
  },
  {
    id: 'dendritic-spine',
    term: 'dendritic spine',
    definition:
      'A tiny knob on a dendrite where a synapse is made. In the brain most excitatory synapses land on spines, which change shape and number with learning.',
    lessons: ['2.1'],
  },
  {
    id: 'depolarisation',
    term: 'depolarisation',
    definition: 'A change in membrane voltage towards zero or above, making the inside less negative.',
    roots: 'de- (away from) + polarisation: the membrane loses some of its charge difference.',
    lessons: ['2.2', '2.3'],
  },
  {
    id: 'dermatome',
    term: 'dermatome',
    definition: 'The strip of skin whose feeling reaches the spinal cord through one pair of spinal nerves. The muscles of one pair are called a myotome.',
    roots: 'derma: skin; tome: cut.',
    lessons: ['4.3'],
  },
  {
    id: 'deterministic',
    term: 'deterministic',
    definition: 'Fully fixed by the rules and the starting state, with no chance involved. A deterministic system can still be impossible to predict in practice.',
    lessons: ['1.3'],
  },
  {
    id: 'diencephalon',
    term: 'Diencephalon',
    definition: 'The division between the hemispheres: thalamus and hypothalamus, around the third ventricle.',
    roots: 'Greek dia: between, enkephalos: brain',
    lessons: ['4.5', '4.7'],
  },
  {
    id: 'diffusion',
    term: 'diffusion',
    definition: 'The spreading of particles from where they are crowded to where they are scarce, driven by their random jiggling.',
    lessons: ['2.2'],
  },
  {
    id: 'distributed-code',
    term: 'Distributed code',
    definition: 'A way to store things as patterns across many neurons, in which every neuron takes part in many patterns. The opposite is a local code, with one cell for one thing.',
    lessons: ['3.5'],
  },
  {
    id: 'dorsal',
    term: 'dorsal',
    definition: 'On the side of the back. In the human head this is the top. The opposite of ventral.',
    roots: 'dorsum: back.',
    lessons: ['4.2'],
  },
  {
    id: 'dualism',
    term: 'dualism',
    definition: 'The idea that mind and body are two different kinds of thing.',
    lessons: ['4.1'],
  },
  {
    id: 'dura-mater',
    term: 'Dura mater',
    definition: 'The outermost of the meninges: thick, tough and grown together with the skull.',
    roots: 'Latin: hard mother',
    lessons: ['4.4'],
  },
  {
    id: 'effector',
    term: 'effector',
    definition: 'A part of the body that can do something when a nerve tells it to: a muscle or a gland.',
    lessons: ['4.1'],
  },
  {
    id: 'efferent',
    term: 'efferent',
    definition: 'Going away from the brain or the spinal cord. Efferent nerve fibres carry commands to muscles and glands.',
    roots: 'ex: out; ferre: to carry. Efferent exits.',
    lessons: ['4.3'],
  },
  {
    id: 'electrostatic-pressure',
    term: 'electrostatic pressure',
    definition:
      'The pull between opposite charges and the push between like charges. A negative inside attracts positive ions and repels negative ones.',
    lessons: ['2.2'],
  },
  {
    id: 'emergence',
    term: 'emergence',
    definition: 'When a whole shows patterns or abilities that none of its parts has alone, because of how the parts interact.',
    roots: 'Latin emergere, to rise up out of.',
    lessons: ['1.2', '1.3', '1.4'],
  },
  {
    id: 'encephalisation-quotient',
    term: 'encephalisation quotient',
    definition: 'The weight of a brain divided by the weight that you would expect for a mammal of that size. For humans it is about 7.',
    roots: 'Greek enkephalos, what is inside the head.',
    lessons: ['4.1'],
  },
  {
    id: 'enteric-nervous-system',
    term: 'enteric nervous system',
    definition: 'The network of a hundred million neurons or more in the wall of the gut. It can run digestion without orders from the brain.',
    roots: 'enteron: gut.',
    lessons: ['4.3'],
  },
  {
    id: 'epsp',
    term: 'EPSP',
    definition:
      'Excitatory postsynaptic potential: a small, brief depolarisation of the postsynaptic membrane that makes the cell more likely to fire.',
    lessons: ['2.5', '2.6'],
  },
  {
    id: 'equilibrium-potential',
    term: 'equilibrium potential',
    definition:
      'The voltage at which an ion’s electrical pull exactly balances its concentration push, so it has no net flow. About +50 mV for sodium and −77 mV for potassium in the squid axon model.',
    lessons: ['2.2', '2.3'],
  },
  {
    id: 'exocytosis',
    term: 'exocytosis',
    definition:
      'Release of a vesicle’s contents by fusing the vesicle with the cell membrane, so that its contents spill outside the cell.',
    roots: 'exo- (outside) + cyto- (cell)',
    lessons: ['2.5'],
  },
  {
    id: 'feature-detector',
    term: 'feature detector',
    definition: 'A neuron that responds best to one feature of the outside world, such as an edge with a certain angle or movement in a certain direction.',
    lessons: ['3.1', '3.5'],
  },
  {
    id: 'forebrain',
    term: 'Forebrain',
    definition: 'Telencephalon and diencephalon together. Also called prosencephalon.',
    lessons: ['4.5'],
  },
  {
    id: 'functional-explanation',
    term: 'functional explanation',
    definition: 'An answer to “why” that points to what a behaviour is good for here and now, such as getting food.',
    lessons: ['1.1'],
  },
  {
    id: 'ganglion',
    term: 'ganglion',
    definition: 'A group of nerve cell bodies that lie together outside the brain and spinal cord. In animals such as insects and leeches, every body segment has its own.',
    roots: 'Greek ganglion, a knot or swelling.',
    lessons: ['4.1', '4.3'],
  },
  {
    id: 'glia',
    term: 'glia',
    definition:
      'The non-neuronal cells of the nervous system. They make myelin, look after the fluid around neurons, defend against infection and help synapses work. There are roughly as many glia as neurons.',
    roots: 'Greek glia, glue: they were once thought to simply hold neurons together.',
    lessons: ['2.1'],
  },
  {
    id: 'glider',
    term: 'glider',
    definition: 'A pattern of five living cells in the Game of Life that rebuilds itself one cell further along a diagonal every four steps, so it appears to move.',
    lessons: ['1.3'],
  },
  {
    id: 'goldman-equation',
    term: 'Goldman equation',
    definition:
      'The formula for the resting potential when several ions can cross at once. Each ion counts in proportion to its permeability and concentrations. Also called the Goldman–Hodgkin–Katz (GHK) equation.',
    lessons: ['2.2'],
  },
  {
    id: 'graceful-degradation',
    term: 'Graceful degradation',
    definition: 'When a system loses parts of itself, it gets slightly worse at everything instead of failing completely at something. Typical of networks that share information across many cells.',
    lessons: ['3.5'],
  },
  {
    id: 'gyrus',
    term: 'Gyrus',
    definition: 'A hill on the surface of the cortex. Plural: gyri.',
    roots: 'Greek gyros, ring or circle',
    lessons: ['4.6'],
  },
  {
    id: 'heart-rate-variability',
    term: 'heart rate variability',
    definition: 'How much the time between two heartbeats changes from one beat to the next. A high value is a sign of an active parasympathetic nervous system.',
    lessons: ['4.3'],
  },
  {
    id: 'hidden-layer',
    term: 'Hidden layer',
    definition: 'A group of neurons between input and output. They listen only to other neurons and talk only to other neurons, and they describe the input in a new way for the next layer.',
    lessons: ['3.3'],
  },
  {
    id: 'hindbrain',
    term: 'Hindbrain',
    definition: 'Metencephalon and myelencephalon together: pons, cerebellum and medulla. Also called rhombencephalon.',
    lessons: ['4.5'],
  },
  {
    id: 'homunculus',
    term: 'Homunculus',
    definition: 'The picture of a body in which every part is as large as its piece of the motor or somatosensory cortex.',
    roots: 'Latin homunculus, little human',
    lessons: ['4.6'],
  },
  {
    id: 'horizontal-section',
    term: 'horizontal section',
    definition: 'A cut parallel to the floor, which divides the top of the brain from the bottom. Also called an axial section.',
    lessons: ['4.2'],
  },
  {
    id: 'hydrocephalus',
    term: 'Hydrocephalus',
    definition: 'Too much cerebrospinal fluid in the head, for example because a passage between the ventricles is blocked.',
    roots: 'Greek hydor: water, kephale: head',
    lessons: ['4.4'],
  },
  {
    id: 'hyperpolarisation',
    term: 'hyperpolarisation',
    definition: 'A change in membrane voltage that makes the inside more negative than at rest.',
    roots: 'hyper- (beyond) + polarisation.',
    lessons: ['2.3'],
  },
  {
    id: 'implementational-level',
    term: 'Implementational level',
    definition: 'Marr’s third level: the physical parts that carry out the steps, such as neurons, a computer chip or fingers.',
    lessons: ['3.6'],
  },
  {
    id: 'inactivation',
    term: 'inactivation',
    definition:
      'A second gate on the voltage-gated sodium channel that plugs it shortly after it opens, and stays shut until the membrane repolarises.',
    lessons: ['2.3'],
  },
  {
    id: 'interneuron',
    term: 'interneuron',
    definition: 'A neuron that connects other neurons within the brain or spinal cord. Most neurons are interneurons.',
    lessons: ['2.1'],
  },
  {
    id: 'ion',
    term: 'ion',
    definition:
      'An atom or molecule with an electric charge. Positive ions are cations (such as Na⁺ and K⁺); negative ions are anions (such as Cl⁻).',
    lessons: ['2.2'],
  },
  {
    id: 'ionotropic-receptor',
    term: 'ionotropic receptor',
    definition: 'A receptor that is itself an ion channel. When transmitter binds, it opens within a fraction of a millisecond.',
    lessons: ['2.5', '2.7'],
  },
  {
    id: 'ipsilateral',
    term: 'ipsilateral',
    definition: 'On the same side of the body. The left half of the nose, for example, is connected to the left half of the brain.',
    roots: 'ipse: the same; latus: side.',
    lessons: ['4.2'],
  },
  {
    id: 'ipsp',
    term: 'IPSP',
    definition:
      'Inhibitory postsynaptic potential: a small change in the postsynaptic membrane, usually a hyperpolarisation, that makes the cell less likely to fire.',
    lessons: ['2.5', '2.6'],
  },
  {
    id: 'lateral',
    term: 'lateral',
    definition: 'Away from the middle, towards the side. The opposite of medial.',
    roots: 'latus: side.',
    lessons: ['4.2'],
  },
  {
    id: 'lateral-fissure',
    term: 'Lateral fissure',
    definition: 'The deep groove above the temporal lobe. Also called the Sylvian fissure.',
    lessons: ['4.6'],
  },
  {
    id: 'lateral-inhibition',
    term: 'lateral inhibition',
    definition:
      'Neighbouring cells suppressing each other’s activity, so differences between neighbours are exaggerated and edges stand out.',
    roots: 'lateral: sideways.',
    lessons: ['6.4'],
  },
  {
    id: 'leak-channel',
    term: 'leak channel',
    definition:
      'An ion channel that stays open at rest. Potassium leak channels are the main reason the resting membrane is inside-negative.',
    lessons: ['2.2'],
  },
  {
    id: 'length-constant',
    term: 'length constant',
    definition:
      'The distance along an axon or dendrite over which a passive voltage change shrinks to about 37 percent (roughly a third) of its size. Thicker and better-insulated axons have longer length constants. Written λ (lambda).',
    lessons: ['2.4', '2.6'],
  },
  {
    id: 'level-of-analysis',
    term: 'level of analysis',
    definition: 'The scale at which something is described and explained, for example molecule, neuron, circuit, brain, person or society. One event can be described correctly at several levels.',
    lessons: ['1.2'],
  },
  {
    id: 'linearly-separable',
    term: 'linearly separable',
    definition: 'Said of two groups of points that can be kept apart by one straight line, or by one flat surface if there are more than two inputs. A single threshold unit can only solve problems of this kind.',
    lessons: ['3.2', '3.3', '3.4'],
  },
  {
    id: 'long-range-inhibition',
    term: 'long-range inhibition',
    definition: 'When active cells hold back cells at some distance, while helping the ones close by. Together, the two make regular spots and stripes.',
    lessons: ['1.4'],
  },
  {
    id: 'mach-bands',
    term: 'Mach bands',
    definition:
      'Light and dark stripes that we see at the edges of a brightness ramp although they are not in the image. Named after Ernst Mach, who described them in 1865.',
    lessons: ['6.4'],
  },
  {
    id: 'medial',
    term: 'medial',
    definition: 'Close to the middle, or on the side that faces the middle. The opposite of lateral.',
    roots: 'medius: middle.',
    lessons: ['4.2'],
  },
  {
    id: 'membrane-potential',
    term: 'membrane potential',
    definition: 'The voltage across a cell’s membrane: the inside measured relative to the outside, in millivolts.',
    lessons: ['2.2'],
  },
  {
    id: 'meninges',
    term: 'Meninges',
    definition: 'Three skins around the brain and the spinal cord: dura mater, arachnoid mater and pia mater, from outside to inside.',
    roots: 'Greek meninx: membrane',
    lessons: ['4.4'],
  },
  {
    id: 'mesencephalon',
    term: 'Mesencephalon (midbrain)',
    definition: 'The middle division: tectum (roof) and tegmentum (floor), around the cerebral aqueduct.',
    roots: 'Greek mesos: middle, enkephalos: brain',
    lessons: ['4.5', '4.8'],
  },
  {
    id: 'metabotropic-receptor',
    term: 'metabotropic receptor',
    definition:
      'A receptor that is not a channel. It switches on a G protein inside the cell, which then opens or closes channels or changes the cell’s chemistry. Slower than an ionotropic receptor, and longer lasting.',
    lessons: ['2.5', '2.7'],
  },
  {
    id: 'metencephalon',
    term: 'Metencephalon',
    definition: 'The division with the pons in front of the fourth ventricle and the cerebellum behind it.',
    roots: 'Greek meta: after, enkephalos: brain',
    lessons: ['4.5', '4.8'],
  },
  {
    id: 'microglia',
    term: 'microglia',
    definition:
      'The smallest glial cells and the immune cells of the brain and spinal cord. They swallow debris and microbes and trigger inflammation after damage.',
    lessons: ['2.1'],
  },
  {
    id: 'molecular-explanation',
    term: 'molecular explanation',
    definition: 'An answer to “why” that points to molecules and what they do, such as actin and myosin in a muscle.',
    lessons: ['1.1'],
  },
  {
    id: 'monism',
    term: 'monism',
    definition: 'The idea that there is only one kind of thing. In neuroscience: the mind is something that the brain does.',
    lessons: ['4.1'],
  },
  {
    id: 'motor-neuron',
    term: 'motor neuron',
    definition: 'A neuron that carries commands from the brain and spinal cord to muscles or glands.',
    lessons: ['2.1'],
  },
  {
    id: 'multiple-sclerosis',
    term: 'multiple sclerosis (MS)',
    definition:
      'A disease in which the immune system attacks myelin in the brain and spinal cord. Signals slow down or fail, causing symptoms such as blurred vision, numbness, weakness and fatigue.',
    lessons: ['2.4'],
  },
  {
    id: 'multipolar-neuron',
    term: 'multipolar neuron',
    definition: 'A neuron with one axon and many dendrites. The most common shape, including motor neurons and most interneurons.',
    lessons: ['2.1'],
  },
  {
    id: 'myelencephalon',
    term: 'Myelencephalon',
    definition: 'The last division of the brain: the medulla, which continues into the spinal cord.',
    roots: 'Greek myelos: marrow, enkephalos: brain',
    lessons: ['4.5', '4.8'],
  },
  {
    id: 'myelin',
    term: 'myelin',
    definition:
      'Layers of fatty membrane wrapped around an axon by glial cells. It insulates the axon so that action potentials travel much faster.',
    lessons: ['2.1', '2.4'],
  },
  {
    id: 'neglect',
    term: 'Neglect',
    definition: 'Failure to notice one side of the world, usually the left after damage to the right parietal cortex, although the eyes work.',
    lessons: ['4.4', '4.6'],
  },
  {
    id: 'neighbourhood',
    term: 'neighbourhood',
    definition: 'The cells that one cell can “see” when it decides its next state. In a one-dimensional cellular automaton that is usually its left neighbour, itself and its right neighbour.',
    lessons: ['1.3'],
  },
  {
    id: 'nernst-equation',
    term: 'Nernst equation',
    definition:
      'The formula for one ion’s equilibrium potential: the voltage at which its electrical pull exactly balances its concentration push.',
    roots: 'Named after Walther Nernst, who derived it in 1889.',
    lessons: ['2.2'],
  },
  {
    id: 'nerve-net',
    term: 'nerve net',
    definition: 'The simplest kind of nervous system: neurons spread evenly through the body and connected with their neighbours, without a centre. Hydras and jellyfish have one.',
    lessons: ['4.1'],
  },
  {
    id: 'neural-tube',
    term: 'Neural tube',
    definition: 'The hollow tube on the back of the embryo, closed in week four, from which the brain and the spinal cord grow. Its hollow becomes the ventricles.',
    lessons: ['4.5'],
  },
  {
    id: 'neuraxis',
    term: 'neuraxis',
    definition: 'The line through the middle of the nervous system, from the front of the brain to the end of the spinal cord. It is straight in a fish and bent by about 90 degrees in a standing person.',
    lessons: ['4.2'],
  },
  {
    id: 'neuron',
    term: 'neuron',
    definition:
      'A nerve cell: the cell type that receives, combines and sends electrical and chemical signals. The human brain has about 86 billion of them.',
    lessons: ['2.1'],
  },
  {
    id: 'neurotransmitter',
    term: 'neurotransmitter',
    definition: 'A chemical that a neuron releases at a synapse to pass a signal to another cell.',
    lessons: ['2.5', '2.7'],
  },
  {
    id: 'node-of-ranvier',
    term: 'node of Ranvier',
    definition:
      'A short bare gap between two myelin segments, crowded with voltage-gated sodium channels. The action potential is rebuilt at each node.',
    roots: 'Named after Louis-Antoine Ranvier, who described the gaps in 1878.',
    lessons: ['2.1', '2.4'],
  },
  {
    id: 'ocular-dominance',
    term: 'ocular dominance',
    definition: 'The preference of a cell in the visual cortex for signals from one eye. Cells with the same preference form stripes or columns.',
    roots: 'Latin oculus, eye.',
    lessons: ['1.4'],
  },
  {
    id: 'oligodendrocyte',
    term: 'oligodendrocyte',
    definition: 'A glial cell of the brain and spinal cord that makes myelin. One oligodendrocyte wraps segments of many different axons.',
    roots: 'Greek oligos, few + dendron, tree + kytos, cell: a cell with a few branches.',
    lessons: ['2.1', '2.4'],
  },
  {
    id: 'ontogeny',
    term: 'ontogeny',
    definition: 'The development of one individual, from egg to adult. A developmental, or ontogenetic, explanation points to growth and learning during a life.',
    roots: 'Greek on, being, and genesis, origin',
    lessons: ['1.1'],
  },
  {
    id: 'parasympathetic',
    term: 'parasympathetic nervous system',
    definition: 'The division of the autonomic nervous system that lets the body recover: rest and digest. Its nerves leave the brainstem and the lowest part of the spinal cord.',
    roots: 'para: beside.',
    lessons: ['4.3'],
  },
  {
    id: 'penumbra',
    term: 'Penumbra',
    definition: 'Brain tissue around the core of a stroke that is silent but still alive. It can be saved if blood returns in time.',
    roots: 'Latin paene: almost, umbra: shadow',
    lessons: ['4.4'],
  },
  {
    id: 'perceptron',
    term: 'Perceptron',
    definition: 'A single model neuron that learns its weights from its own mistakes. It can learn every task that one straight border can solve, and no other.',
    lessons: ['3.4'],
  },
  {
    id: 'peripheral-nervous-system',
    term: 'peripheral nervous system (PNS)',
    definition:
      'All the nerves outside the brain and spinal cord, which carry signals between the central nervous system and the rest of the body.',
    lessons: ['2.1', '4.3'],
  },
  {
    id: 'permeability',
    term: 'permeability',
    definition: 'How easily an ion can cross a membrane. It depends on how many open channels there are for that ion.',
    lessons: ['2.2'],
  },
  {
    id: 'phylogeny',
    term: 'phylogeny',
    definition: 'The evolutionary history of a species. An evolutionary, or phylogenetic, explanation points to what happened to its ancestors.',
    roots: 'Greek phylon, tribe, and genesis, origin',
    lessons: ['1.1'],
  },
  {
    id: 'physiological-explanation',
    term: 'physiological explanation',
    definition: 'An answer to “why” that points to what happened in the body just before, such as spikes that travel from the eye to the brain to a muscle.',
    lessons: ['1.1'],
  },
  {
    id: 'pia-mater',
    term: 'Pia mater',
    definition: 'The innermost of the meninges: a very thin skin that follows the brain into every groove.',
    roots: 'Latin: tender mother',
    lessons: ['4.4'],
  },
  {
    id: 'posterior',
    term: 'posterior',
    definition: 'At the back of the body or the brain. The opposite of anterior.',
    roots: 'post: after.',
    lessons: ['4.2'],
  },
  {
    id: 'postsynaptic',
    term: 'postsynaptic',
    definition: 'On the receiving side of a synapse.',
    roots: 'post- (after) + synapse',
    lessons: ['2.5'],
  },
  {
    id: 'presynaptic',
    term: 'presynaptic',
    definition: 'On the sending side of a synapse.',
    roots: 'pre- (before) + synapse',
    lessons: ['2.5'],
  },
  {
    id: 'primary-motor-cortex',
    term: 'Primary motor cortex',
    definition: 'The precentral gyrus. It sends commands to the muscles of the opposite side of the body, and is laid out as a map of the body.',
    lessons: ['4.6'],
  },
  {
    id: 'primary-somatosensory-cortex',
    term: 'Primary somatosensory cortex',
    definition: 'The postcentral gyrus, where touch from the opposite side of the body arrives. It is laid out as a map of the body.',
    lessons: ['4.6'],
  },
  {
    id: 'primary-visual-cortex',
    term: 'primary visual cortex',
    definition: 'The first part of the cortex to receive signals from the eyes, at the back of the occipital lobe. Also called V1 or striate cortex.',
    lessons: ['1.4', '4.6'],
  },
  {
    id: 'receptive-field',
    term: 'receptive field',
    definition: 'The region of the sensory surface (for example, a patch of retina) where a stimulus changes a neuron’s firing.',
    lessons: ['6.4'],
  },
  {
    id: 'reductionism',
    term: 'reductionism',
    definition: 'The strategy of explaining a whole by its parts, such as explaining an action potential by the ion channels in the membrane.',
    roots: 'Latin reducere, to lead back',
    lessons: ['1.2'],
  },
  {
    id: 'reflex',
    term: 'reflex',
    definition: 'A fast, automatic answer to a stimulus over a short path of neurons, without waiting for the brain.',
    roots: 'Latin reflectere, to bend back.',
    lessons: ['4.1', '4.8'],
  },
  {
    id: 'refractory-period',
    term: 'refractory period',
    definition:
      'The time after a spike when a second spike is impossible (absolute) or needs a stronger stimulus (relative), because sodium channels are still inactivated and potassium channels still open.',
    roots: 'Latin refractarius, stubborn.',
    lessons: ['2.3'],
  },
  {
    id: 'repolarisation',
    term: 'repolarisation',
    definition: 'The return of the membrane voltage towards its negative resting value after a depolarisation.',
    lessons: ['2.3'],
  },
  {
    id: 'resting-potential',
    term: 'resting potential',
    definition: 'The membrane potential of a neuron that is not being stimulated, typically about −70 millivolts (inside negative).',
    lessons: ['2.2'],
  },
  {
    id: 'reuptake',
    term: 'reuptake',
    definition:
      'Clearing a neurotransmitter from the synaptic cleft by carrying it back into the terminal, or into a glial cell, through transporter proteins.',
    lessons: ['2.5', '2.7'],
  },
  {
    id: 'rostral',
    term: 'rostral',
    definition: 'Towards the nose, along the neuraxis. The opposite of caudal.',
    roots: 'rostrum: beak.',
    lessons: ['4.2'],
  },
  {
    id: 'sagittal-section',
    term: 'sagittal section',
    definition: 'A cut from front to back and from top to bottom, which divides left from right. If it runs exactly through the middle it is called midsagittal.',
    roots: 'sagitta: arrow, like one that flies straight towards you.',
    lessons: ['4.2'],
  },
  {
    id: 'saltatory-conduction',
    term: 'saltatory conduction',
    definition:
      'The way an action potential travels along a myelinated axon: rebuilt at each node of Ranvier, it seems to jump from node to node, which is much faster than in a bare axon.',
    roots: 'Latin saltare, to jump.',
    lessons: ['2.4'],
  },
  {
    id: 'schwann-cell',
    term: 'Schwann cell',
    definition:
      'A glial cell of the peripheral nerves. Each one wraps a single segment of one axon in myelin, and after injury Schwann cells guide the axon as it regrows.',
    lessons: ['2.1', '2.4'],
  },
  {
    id: 'sensory-neuron',
    term: 'sensory neuron',
    definition: 'A neuron that carries information from the senses into the brain and spinal cord.',
    lessons: ['2.1'],
  },
  {
    id: 'sensory-receptor',
    term: 'sensory receptor',
    definition: 'A cell that turns something in the world or in the body, such as light, touch or a chemical, into an electrical signal. Not to be confused with a receptor protein, to which a transmitter binds.',
    lessons: ['4.1'],
  },
  {
    id: 'simple-cell',
    term: 'simple cell',
    definition: 'A cell in the primary visual cortex that responds best to a bar or edge with a certain angle at one exact place.',
    lessons: ['3.1'],
  },
  {
    id: 'sodium-potassium-pump',
    term: 'sodium-potassium pump',
    definition:
      'A membrane protein that uses energy from ATP to move 3 Na⁺ out of the cell and 2 K⁺ in. It keeps the concentration gradients that the resting potential depends on.',
    lessons: ['2.2'],
  },
  {
    id: 'soma',
    term: 'soma (cell body)',
    definition:
      'The part of a neuron that holds the nucleus and makes the proteins the whole cell needs. Inputs from the dendrites add up here.',
    roots: 'Greek soma, body.',
    lessons: ['2.1'],
  },
  {
    id: 'somatic-nervous-system',
    term: 'somatic nervous system',
    definition: 'The part of the peripheral nervous system that deals with the outside world: it brings news from the skin, the muscles and the senses, and it moves the skeletal muscles.',
    roots: 'soma: body.',
    lessons: ['4.3'],
  },
  {
    id: 'spatial-summation',
    term: 'spatial summation',
    definition: 'Adding up postsynaptic potentials from different synapses that are active at about the same time.',
    lessons: ['2.6'],
  },
  {
    id: 'spinal-nerve',
    term: 'spinal nerve',
    definition: 'One of the 31 pairs of nerves that leave the spinal cord, each with afferent and efferent fibres.',
    lessons: ['4.3'],
  },
  {
    id: 'stroke',
    term: 'Stroke',
    definition: 'Sudden loss of brain function because a part of the brain gets no blood. An artery is shut by a clot (ischaemic, most cases) or has burst (haemorrhagic).',
    lessons: ['4.4'],
  },
  {
    id: 'sulcus',
    term: 'Sulcus',
    definition: 'A groove between two gyri. Plural: sulci. A very deep one is called a fissure.',
    roots: 'Latin sulcus, the furrow of a plough',
    lessons: ['4.6'],
  },
  {
    id: 'supervised-learning',
    term: 'Supervised learning',
    definition: 'Learning with a teacher: after every example, the learner is told what the right answer would have been and corrects itself.',
    lessons: ['3.4'],
  },
  {
    id: 'sympathetic',
    term: 'sympathetic nervous system',
    definition: 'The division of the autonomic nervous system that prepares the body for effort: fight, flight or freeze. Its nerves leave the middle of the spinal cord.',
    lessons: ['4.3'],
  },
  {
    id: 'synapse',
    term: 'synapse',
    definition:
      'A junction where a neuron passes a signal to another cell. At a chemical synapse, the signal crosses as a neurotransmitter.',
    roots: 'Greek syn (together) + haptein (to fasten)',
    lessons: ['2.5'],
  },
  {
    id: 'synaptic-cleft',
    term: 'synaptic cleft',
    definition: 'The narrow gap, about 20 to 40 nanometres wide, between the presynaptic terminal and the postsynaptic membrane.',
    lessons: ['2.5'],
  },
  {
    id: 'synaptic-vesicle',
    term: 'synaptic vesicle',
    definition: 'A tiny bubble of membrane in the terminal, filled with thousands of neurotransmitter molecules.',
    lessons: ['2.5'],
  },
  {
    id: 'telencephalon',
    term: 'Telencephalon',
    definition: 'The front division of the brain: cerebral cortex, white matter, basal ganglia, hippocampus and amygdala. Its hollow spaces are the lateral ventricles.',
    roots: 'Greek telos: end, enkephalos: brain',
    lessons: ['4.5', '4.6', '4.7'],
  },
  {
    id: 'temporal-summation',
    term: 'temporal summation',
    definition: 'Adding up postsynaptic potentials that arrive in quick succession, before the earlier ones have faded.',
    lessons: ['2.6'],
  },
  {
    id: 'terminal-button',
    term: 'terminal button',
    definition:
      'The swelling at the end of an axon branch that releases neurotransmitter at a synapse. Also called an axon terminal or synaptic bouton.',
    lessons: ['2.1'],
  },
  {
    id: 'tetraethylammonium',
    term: 'tetraethylammonium (TEA)',
    definition: 'A laboratory chemical that blocks many voltage-gated potassium channels.',
    lessons: ['2.3'],
  },
  {
    id: 'tetrodotoxin',
    term: 'tetrodotoxin (TTX)',
    definition: 'A toxin from pufferfish and some other animals that blocks voltage-gated sodium channels from the outside.',
    roots: 'Tetraodontiformes, the order of fish that includes pufferfish.',
    lessons: ['2.3'],
  },
  {
    id: 'threshold',
    term: 'threshold',
    definition:
      'The membrane voltage at which enough voltage-gated sodium channels open for the depolarisation to feed itself and an action potential to follow.',
    lessons: ['2.3'],
  },
  {
    id: 'time-constant',
    term: 'time constant',
    definition:
      'How quickly a membrane’s voltage settles after a change: the time it takes to get about 63 percent of the way to its new level. Written τ (tau).',
    lessons: ['2.6'],
  },
  {
    id: 'truth-table',
    term: 'truth table',
    definition: 'A list of all combinations of yes-or-no inputs, with the right output for each.',
    lessons: ['3.2', '3.3'],
  },
  {
    id: 'undershoot',
    term: 'undershoot',
    definition:
      'The short dip below the resting potential at the end of a spike, caused by potassium channels that are slow to close. Also called the after-hyperpolarisation.',
    lessons: ['2.3'],
  },
  {
    id: 'unipolar-neuron',
    term: 'unipolar neuron',
    definition:
      'A neuron with one stalk that splits into two branches, one from the skin and one into the spinal cord. Touch and pain neurons have this shape. Also called pseudo-unipolar.',
    lessons: ['2.1'],
  },
  {
    id: 'vagus-nerve',
    term: 'vagus nerve',
    definition: 'The tenth cranial nerve. It runs from the brainstem to the throat, heart, lungs, stomach and gut, and carries most of the parasympathetic traffic. About 80% of its fibres are afferent.',
    roots: 'vagus: wandering.',
    lessons: ['4.3'],
  },
  {
    id: 'ventral',
    term: 'ventral',
    definition: 'On the side of the belly. In the human head this is the bottom. The opposite of dorsal.',
    roots: 'venter: belly.',
    lessons: ['4.2'],
  },
  {
    id: 'ventricle',
    term: 'Ventricle',
    definition: 'One of four connected hollow rooms inside the brain, filled with cerebrospinal fluid: two lateral ventricles, the third and the fourth.',
    roots: 'Latin ventriculus: little belly',
    lessons: ['4.4', '4.5'],
  },
  {
    id: 'voltage-gated-channel',
    term: 'voltage-gated channel',
    definition: 'A protein pore in the membrane that opens or closes when the voltage across the membrane changes.',
    lessons: ['2.3'],
  },
  {
    id: 'weight',
    term: 'weight',
    definition: 'A number that says how strongly one unit affects another. Positive weights excite, negative weights inhibit. In the brain, the strength of a synapse plays this role.',
    lessons: ['3.1', '3.2', '3.4'],
  },
  {
    id: 'wernicke-area',
    term: 'Wernicke’s area',
    definition: 'The back of the superior temporal gyrus, usually on the left, that is needed to understand language. After damage, speech is fluent but full of wrong and invented words.',
    lessons: ['4.6'],
  },
  {
    id: 'xor',
    term: 'XOR',
    definition: 'Exclusive or: true if exactly one of two inputs is true. It is not linearly separable, so one threshold unit cannot compute it.',
    roots: 'short for exclusive OR',
    lessons: ['3.2', '3.3'],
  },
];

export function getTerm(id: string): GlossaryEntry | undefined {
  return glossary.find((g) => g.id === id);
}
