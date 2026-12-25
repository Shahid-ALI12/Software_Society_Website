// Real faculty papers, taken from NTU's public profile pages. Added from Admin > Researches.
const dcs='https://ntu.edu.pk/profile.php?facid=118&deptid=40';
const ai='https://www.ntu.edu.pk/profile.php?facid=9&deptid=8';
const row=(title,authors,year,category,description,link)=>({title,authors,year,category,description,link});
// Public domain or CC0 photos on Wikimedia Commons. They illustrate the topic; they are not from the papers.
const photos=[
 ['X-ray%28Chest%29Cancer.jpg','Chest X-ray'],
 ['Students_using_a_computer_laptop_01.jpg','Students using a laptop'],
 ['Man_and_woman_using_electronic_device_free_image_%2832851415932%29.jpg','Two people using phones and tablets'],
 ['Laptop-2411303_960_720.jpg','Laptop'],
 ['Wheat_leaf_rust_on_wheat.jpg','Leaf rust disease on wheat'],
 ['Augmented-reality-1957411_1920.jpg','Augmented reality on a device']
];
export const photoFiles=photos.map(p=>p[0]);
export const starterResearch=[
 row('A multi-scale CNN with atrous spatial pyramid pooling for enhanced chest-based disease detection','Muhammad Abdullah Shah Bukhari, Faisal Bukhari, Muhammad Asif, Hanan Aljuaid, Waheed Iqbal','2025','AI in Health','A deep learning approach to detecting chest diseases. Published in PeerJ Computer Science.',dcs),
 row('Leveraging PSO-MLP for Intelligent Assessment of Student Learning in Remote Environments: A Multimodal Approach','Jing Wang, Muhammad Asif','2025','AI in Education','A study on assessing student learning in remote settings using several kinds of data. Published in PeerJ Computer Science.',dcs),
 row('Sentiment Analysis and Consumer Purchase Intention Prediction Based on BERT and DBLSTM','Changzheng Yang, Mengmeng Guo, Muhammad Asif','2025','Data and Language','Using language models to read sentiment and predict whether consumers intend to buy. Published in the Journal of Organizational and End User Computing.',dcs),
 row('Leveraging Multilingual Transformer for Multiclass Sentiment Analysis in Code-Mixed Data of Low-Resource Languages','Muhammad Kashif Nazir, C.M. Nadeem Faisal, Muhammad Asif Habib, Haseeb Ahmad','2025','AI and Language','Finding sentiment in text that mixes languages with few digital resources. Published in IEEE Access.','https://ieeexplore.ieee.org/document/10835765/'),
 row('An Efficient Smart Phone Application for Wheat Crop Diseases Detection Using Advanced Machine Learning','Awais Amir Niaz, Rahan Ashraf, Toqeer Mahmood, CM Nadeem Faisal, Muhammad Mobeen Abid','2025','AI','A phone app that uses machine learning to detect diseases in wheat crops. Published in PLOS ONE.','https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0312768'),
 row('ARLexic Game: An Augmented Reality-based Serious Game for Training of Dyslexic and Dysgraphic Children','Humael Hussain, CM Nadeem Faisal, Muhammad Asif Habib, Martin Gonzalez-Rodriguez, Daniel Fernandez-Lanvin, Javier De Andres','2023','Augmented Reality','An augmented reality game to help train children with dyslexia and dysgraphia. Published in Virtual Reality.','https://link.springer.com/article/10.1007/s10055-023-00862-4')
].map((r,i)=>({...r,homeFeatured:i===0||i===3?'yes':'no',displayOrder:String(i+1),image:`https://www.sose-ntu.page/api/photo?n=${i+1}`,alt:photos[i][1]}));

// Papers added earlier were saved with a plain pattern cover. Show the topic photo instead.
export function withPhoto(data){
 if(!/\/assets\/research\/cover-|commons\.wikimedia\.org/.test(String(data?.image)))return data;
 const paper=starterResearch.find(p=>p.title===data.title);
 return paper?{...data,image:paper.image,alt:paper.alt}:data;
}
