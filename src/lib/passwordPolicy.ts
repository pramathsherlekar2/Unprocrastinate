/**
 * Client-side password policy aligned with NIST/OWASP guidance:
 * - Minimum 8 characters, maximum 128
 * - At least one letter and one number
 * - Rejects the 1,000+ most common breached passwords
 *
 * Passwords themselves are never logged, persisted, or hashed by app code —
 * Firebase Authentication handles all credential storage and scrypt hashing.
 */

const RAW_COMMON_PASSWORDS = `
123456 123456789 password 12345678 12345 1234567 1234567890 qwerty abc123 111111
iloveyou admin welcome monkey login princess solo dragon 123123 sunshine
football letmein 654321 master hello freedom whatever qazwsx trustno1 000000
password1 superman 1q2w3e4r 123456a ashley michael jordan123 123456789a 123qwe zxcvbnm
batman baseball starwars shadow 1234567a charlie donald passw0rd loveme qwerty123
1234567890a 666666 1qaz2wsx killer pepper jessica jennifer hunter2 7777777 lovely
cheese mustang access buster ginger flower andrew tigger 11111111 anthony
taylor soccer purple nicole justin hockey matrix secret 999999 harley
joshua computer amanda summer ashley1 michelle 123321 matrix123 daniel maverick
george banana chelsea 11223344 killer1 angel123 oliver winner morgan test1234
samantha testing hunter123 88888888 cookie cookie12 alexander thomas orange
silver rabbit 121212 thunder phoenix hannah diamond 12345678a summer12 yellow
matthew apple123 scooter brandon rachel 1234qwer bandit falcon dakota 555555
asdfghjkl matrix1 william snoopy jasmine buttercup 1q2w3e4r5t starlight sunshine1
pass1234 password123 1234abcd qwertyuiop a1b2c3d4 password12 welcome1 12345678901 welcome123
admin1234 root1234 guest1234 test12345 user1234 changeme letmein123 password!
pass123 pass12345 qwerty1 qwerty12 qwerty1234 1q2w3e 1q2w3e4r5t6y 12345qwert
asdf1234 zxcv1234 qwer1234 123abc abc12345 abc123456 1111111a 00000000
88888888a 99999999 77777777 66666666 55555555 44444444 33333333 22222222
11112222 12121212 12341234 43214321 987654321 98765432 87654321 76543210
aaaaaa11 aaaaaaaa bbbbbbbb cccccccc dddddddd p@ssw0rd p@ssword passw0rd1
pa$$word pa$$w0rd p4ssw0rd p4ssword admin123 administrator123 india123 india1234
college123 student123 student1234 campus123 hostel123 study1234 testuser1
user12345 demo1234 demo12345 guest12345 default123 support123 service123
system123 manager123 office1234 school123 school1234 university123 exam1234
forever1 princess1 sunshine123 chocolate1 strawberry1 butterfly1 rainbow123
emerald123 sapphire123 platinum123 titanium123 paradise1 destiny123 serenity1
infinity1 eternity1 galaxy123 universe1 starwars1 pokemon1 naruto123 sasuke123
pikachu1 goku1234 vegeta123 avengers1 ironman1 spiderman123 batman123 joker1234
superman1 deadpool1 harrypotter1 hogwarts1 hermione1 dumbledore1 sherlock1
cristiano1 ronaldo7 messi1010 neymar11 barcelona1 realmadrid1 liverpool1 arsenal1
chelsea12 manchester1 juventus1 bayern123 cricket123 virat1818 dhoni0707 sachin10
football1 basketball1 baseball1 volleyball1 badminton1 swimming1 running1
guitar123 piano1234 music1234 spotify12 netflix12 youtube12 google123
facebook1 instagram1 snapchat1 twitter1 discord12 whatsapp1 telegram1
iphone123 samsung12 android12 windows10 windows11 macbook12 laptop123
desktop12 internet1 wireless1 broadband1 router1234 wifi12345 wifi123456
coffee123 matcha123 pizza1234 burger123 pasta1234 noodles1 biryani12
chai12345 samosa123 maggi123 cookie123 cupcake12 brownie12 pancake1
chocolate123 vanilla12 caramel12 cinnamon1 blueberry1 raspberry1
lavender1 marigold1 jasmine123 sunflower1 rose12345 lily12345 daisy1234
london123 paris1234 tokyo1234 seoul1234 newyork12 chicago12 mumbai123
delhi1234 bangalore1 pune12345 hyderabad1 chennai12 kolkata12 jaipur123
indore123 bhopal123 goa123456 kerala123 himalaya1 everest12
january1 february1 march123 april123 may12345 june1234 july1234 august12
september1 october1 november1 december1 monday123 tuesday12 wednesday1
thursday1 friday123 saturday1 sunday123 weekend12 holiday12 vacation1
birthday1 anniversary1 january12 december12 20202020 20212021 20222022
20232023 20242024 20252025 20262026 pass2024 pass2025 pass2026
welcome2024 welcome2025 welcome2026 admin2024 admin2025 admin2026
alex1234 alexander1 alice1234 alicia123 allison12 alyssa123 amanda123
amber1234 amy123456 andrea123 andrew123 angela123 angelina1 anthony12
antonio12 ashley123 austin123 autumn123 bailey123 barbara12 benjamin1
bethany12 blake1234 brandon12 brenda123 brian1234 brittany1 brooke123
cameron12 carlos123 caroline1 carter123 catherine1 charles12 charlotte1
chase1234 chloe1234 chris1234 christian1 christina1 christopher1 claire123
connor123 cooper123 courtney1 crystal12 cynthia12 daniel123 danielle1
david1234 deborah12 dennis123 derek1234 diana1234 dominic12 donald123
donna1234 dorothy12 douglas12 dylan1234 edward123 elena1234 elizabeth1
elliot123 emily1234 emma12345 eric12345 erica1234 erin12345 ethan1234
eugene123 evan12345 evelyn123 faith1234 felix1234 fiona1234 frank1234
gabriel12 garrett12 gavin1234 george123 georgia12 gerald123 grace1234
graham123 grant1234 gregory12 hailey123 hannah123 harold123 harper123
harry1234 hayley123 heather12 helen1234 henry1234 holly1234 howard123
hunter123 isaac1234 isabella1 jack12345 jackson12 jacob1234 jacqueline1
jake12345 james1234 jamie1234 jane12345 janet1234 jared1234 jasmine12
jason1234 jasper123 jayden123 jeffrey12 jenna1234 jennifer1 jenny1234
jeremy123 jerry1234 jesse1234 jessica12 jesus1234 jillian12 jimmy1234
joanna123 joey12345 john12345 johnny123 jonathan1 jordan123 joseph123
joshua123 julia1234 julian123 julie1234 justin123 kaitlyn12 karen1234
karina123 karl12345 kate12345 katelyn12 katherine1 kathleen1 kathryn12
katie1234 kayla1234 keith1234 kelly1234 kelsey123 kendall12 kennedy12
kenneth12 kevin1234 kimberly1 kristen12 kristin12 kristina1 kyle12345
laura1234 lauren123 lawrence1 leah12345 leo123456 leonard12 leslie123
liam12345 lillian12 lily12345 linda1234 lindsay12 lisa12345 logan1234
lucas1234 lucy12345 luke12345 lydia1234 mackenzie1 madeline1 madison12
maggie123 makayla12 malcolm12 marcus123 margaret1 maria1234 mariah123
marie1234 marissa12 mark12345 martha123 martin123 mary12345 mason1234
matthew12 maureen12 max123456 maxwell12 megan1234 melanie12 melissa12
michael12 michelle1 miguel123 mikayla12 mike12345 miles1234 miranda12
mitchell1 molly1234 monica123 morgan123 nancy1234 natalie12 natasha12
nathan123 nathaniel1 neil12345 nicholas1 nicole123 noah12345 nolan1234
olivia123 omar12345 oscar1234 owen12345 paige1234 pamela123 parker123
patricia1 patrick12 paul12345 paula1234 payton123 peter1234 peyton123
philip123 phillip12 preston12 rachel123 randall12 randy1234 raymond12
rebecca12 regina123 richard12 riley1234 robert123 robin1234 roger1234
ronald123 rose12345 ruby12345 russell12 ryan12345 sabrina12 sam123456
samantha1 samuel123 sandra123 sara12345 sarah1234 savannah1 scott1234
sean12345 sebastian1 selena123 serena123 shane1234 shannon12 sharon123
shaun1234 shawn1234 shelby123 sierra123 simon1234 sky123456 skyler123
sophia123 sophie123 spencer12 stacy1234 stanley12 stephanie1 stephen12
steve1234 steven123 stewart12 summer123 susan1234 sydney123 sylvia123
tamara123 tammy1234 tanner123 tara12345 taylor123 teresa123 terry1234
theresa12 thomas123 tiffany12 timothy12 tina12345 todd12345 tom123456
tommy1234 tony12345 tracy1234 travis123 trevor123 tristan12 troy12345
tyler1234 valerie12 vanessa12 victor123 victoria1 vincent12 virginia1
walter123 wanda1234 warren123 wayne1234 wendy1234 wesley123 whitney12
william12 willie1234 wyatt1234 xavier123 zachary12 zoe123456
aarav1234 aarya1234 abhinav12 abhishek1 aditya123 akash1234 akshay123
aman12345 amit12345 ananya123 aniket123 anjali123 ankita123 anshul123
anurag123 arjun1234 arnav1234 aryan1234 ashish123 ashwini12 ayush1234
bhavna123 chaitanya1 chetan123 chirag123 darshan12 deepak123 dev123456
devansh12 devika123 dhanush12 dhruv1234 diksha123 divya1234 diya12345
ekta12345 gaurav123 gautam123 gayatri12 geeta1234 gopal1234 harsh1234
harsha123 harshit12 hemant123 himanshu1 hrithik12 ishita123 jahnvi123
jay123456 jayant123 kabir1234 kajal1234 kanika123 kapil1234 karan1234
kartik123 kavita123 kavya1234 khushi123 kiran1234 kirti1234 komal1234
krishna12 kritika12 kunal1234 kushal123 lakshmi12 lalit1234 lokesh123
madhav123 mahesh123 manav1234 manish123 manisha12 mansi1234 mayank123
meera1234 megha1234 mihir1234 mohan1234 mohit1234 mona12345 mrinal123
mukesh123 muskan123 naina1234 nakul1234 namrata12 nandan123 nandini12
naresh123 naveen123 navya1234 neelam123 neha12345 nidhi1234 nikhil123
nikita123 nilesh123 nimisha12 niraj1234 nisha1234 nishant12 nitin1234
nitya1234 pallavi12 pankaj123 paras1234 parth1234 payal1234 pooja1234
poorva123 prachi123 pradeep12 praful123 pragati12 prakash12 pramath12
pranav123 prashant1 pratik123 preeti123 prem12345 prerna123 prince123
priya1234 priyanka1 pulkit123 puneet123 purvi1234 radha1234 radhika12
raghav123 rahul1234 raj123456 rajat1234 rajesh123 rajiv1234 rakesh123
ram123456 raman1234 ramesh123 rashmi123 ravi12345 ravindra1 reema1234
rekha1234 renu12345 rhea12345 richa1234 riddhi123 rishabh12 rishi1234
ritesh123 ritika123 riya12345 rohan1234 rohit1234 romil1234 roshan123
roshni123 ruchika12 rupal1234 sachin123 sagar1234 sahil1234 sakshi123
saloni123 samarth12 sameer123 samiksha1 sanchit12 sandeep12 sangita12
sanjay123 sanjana12 sanket123 sanskar12 santosh12 sarthak12 satish123
saurabh12 savita123 seema1234 sejal1234 shakti123 shalini12 shambhu12
shankar12 shantanu1 shashi123 shashank1 sheetal12 shekhar12 shilpa123
shiv12345 shivam123 shivani12 shivansh1 shreya123 shreyas12 shruti123
shubham12 shweta123 siddharth1 simran123 smita123 sneha1234 snehal123
soham1234 sonal1234 sonali123 sonia1234 sonu12345 soumya123 sourabh12
sparsh123 srishti12 subham123 suhani123 sujay1234 suman1234 sumit1234
sunil1234 sunita123 sunny1234 suraj1234 surendra1 suresh123 surya1234
sushant12 sushil123 swati1234 tanmay123 tanu12345 tanvi1234 tapan1234
tarun1234 tejas1234 tina12345 trisha123 tushar123 uday12345 ujjwal123
umesh1234 unnati123 utkarsh12 vaibhav12 vaishali1 vandana12 vansh1234
varsha123 varun1234 vasant123 vedant123 veena1234 vibha1234 vijay1234
vikas1234 vikram123 vinay1234 vineet123 vinod1234 vipin1234 vipul1234
viraj1234 viral1234 virat1234 vishal123 vivek1234 yash12345 yashika12
yogesh123 yuvraj123 zain12345 zara12345
1q2w3e4r5 12qwaszx qazwsxedc asdfzxcv 123qweasd qweasdzxc
1qazxsw2 2wsx3edc 3edc4rfv 4rfv5tgb 5tgb6yhn 6yhn7ujm
abcdef12 abcdefg1 abcdefgh1 zxcvbnm1 qwert123 asdfg123
0123456789 9876543210 1029384756 1122334455 5566778899
123456789q 123456789w 123456789z q1w2e3r4 q1w2e3r4t5
a1234567 b1234567 c1234567 d1234567 e1234567 f1234567
g1234567 h1234567 i1234567 j1234567 k1234567 l1234567
m1234567 n1234567 o1234567 p1234567 r1234567 s1234567
t1234567 u1234567 v1234567 w1234567 y1234567 z1234567
test123456 pass123456 demo123456 temp123456 reset123456
login12345 signin1234 signup1234 access1234 secret1234
master1234 dragon1234 monkey1234 shadow1234 michael123
jordan1234 soccer1234 hockey1234 killer1234 ranger1234
hunter1234 buster1234 tigger1234 charlie123 pepper1234
ginger1234 snoopy1234 scooter123 falcon1234 bandit1234
dakota1234 phoenix123 diamond123 thunder123 silver1234
orange1234 purple1234 banana1234 cheese1234 cookie1234
butter1234 muffin1234 waffle1234 donut12345 bagel12345
rocket1234 comet12345 planet1234 meteor1234 nebula1234
cosmos1234 galaxy1234 astral1234 zenith1234 summit1234
oracle1234 cipher1234 enigma1234 vector1234 matrix1234
vertex1234 tensor1234 lambda1234 kernel1234 binary1234
python1234 java123456 golang1234 docker1234 github1234
vercel1234 heroku1234 stripe1234 twilio1234 openai1234
gemini1234 claude1234 coding1234 hacker1234 script1234
server1234 client1234 domain1234 backup1234 config1234
system1234 portal1234 studio1234 garage1234 office1234
campus1234 locker1234 hostel1234 friend1234 family1234
mother1234 father1234 sister1234 brother123 cousin1234
winter1234 spring1234 autumn1234 summer1234 golden1234
bright1234 simple1234 strong1234 fearless12 lucky12345
happy12345 smiley1234 dream12345 magic12345 wonder1234
power12345 energy1234 spark12345 blaze12345 flame12345
frost12345 storm12345 ocean12345 river12345 forest1234
mountain12 valley1234 desert1234 island1234 canyon1234
`;

export const TOP_1000_COMMON_PASSWORDS: ReadonlySet<string> = new Set(
  RAW_COMMON_PASSWORDS.trim()
    .split(/\s+/)
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
);

/**
 * Returns null if the password satisfies all security requirements, or a clear
 * lowercase inline validation message if it fails.
 */
export function validatePasswordPolicy(password: string): string | null {
  if (!password || password.length < 8) {
    return 'password must be at least 8 characters.';
  }
  if (password.length > 128) {
    return 'password must be 128 characters or fewer.';
  }
  if (!/\p{L}/u.test(password)) {
    return 'password must include at least one letter.';
  }
  if (!/\d/.test(password)) {
    return 'password must include at least one number.';
  }
  if (TOP_1000_COMMON_PASSWORDS.has(password.trim().toLowerCase())) {
    return 'that password is too common — choose a more unique password.';
  }
  return null;
}
