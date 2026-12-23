export type LegalSection = { heading: string; body: string[] };
export type LegalDoc = {
  title: string;
  updatedLabel: string;
  intro: string;
  sections: LegalSection[];
};

export const LEGAL_PATHS = {
  terms: "/legal/terms",
  privacy: "/legal/privacy",
} as const;

export const TERMS_JA: LegalDoc = {
  title: "利用規約",
  updatedLabel: "制定日：2026年12月23日",
  intro:
    "本利用規約（以下「本規約」といいます。）は、MyCrate合同会社（以下「当社」といいます。）が提供するダンスの立ち位置・フォーメーション制作ツール「ChoreoCore」（以下「本サービス」といいます。）の利用条件を定めるものです。本サービスをご利用になる前に、本規約をお読みください。本サービスを利用した時点で、本規約に同意したものとみなします。運営者に関する事項は、特定商取引法に基づく表記（/legal/tokushoho）をご確認ください。",
  sections: [
    {
      heading: "第1条（適用）",
      body: [
        "本規約は、本サービスの利用に関する当社と利用者との間の一切の関係に適用されます。",
        "当社が本サービス上で提示する個別の説明、注意事項、プラン内容等は、本規約の一部を構成します。本規約と個別の説明との間に矛盾がある場合は、特段の定めがない限り、個別の説明が優先します。",
        "利用者が本サービスを通じて第三者のサービスを利用する場合、その第三者の規約等が別途適用されることがあります。",
      ],
    },
    {
      heading: "第2条（サービス内容）",
      body: [
        "本サービスは、ダンスの立ち位置およびフォーメーションの制作を支援するツールです。主な機能には、音楽タイムラインに沿った立ち位置の作成、雛形の利用、共有リンクの発行、動画およびPDFの書き出し、AIによる提案や写真・名簿の読み取り（以下「AI機能」といいます。）が含まれます。",
        "各機能の提供範囲は、利用形態およびプランによって異なります。機能の内容は、改善等のため変更されることがあります。",
        "本サービスは、制作作業を支援するものであり、特定の成果、評価、集客その他の結果を保証するものではありません。",
      ],
    },
    {
      heading: "第3条（利用形態とプラン）",
      body: [
        "本サービスには、登録なしで利用する形態（以下「ゲスト利用」といいます。）、無料アカウント、および有料プラン「PRO」があります。",
        "ゲスト利用では、登録なしでその場で制作を始めることができます。ゲスト利用で作成したデータは、原則として利用者の端末内（ブラウザ）に保存されます。クラウドへの保存および共有リンクの発行にはログインが必要です。ログインが必要な操作を行った場合、本サービスは下書きを保持したうえでログインへ案内するよう努めますが、端末やブラウザの状態等により下書きが保持されない場合があります。",
        "無料アカウントでは、クラウド保存は作品3件まで、1作品あたり10人まで、キューは15個まで、動画書き出しは10回まで利用できます。隊形雛形は、無料アカウントでも制限なく利用できます。生徒共有、共同編集およびAI取り込みは、通常はPROの機能です。",
        "PROでは、作品数、人数、キュー数および動画書き出し回数の上限が無制限となり、生徒共有、共同編集およびAI機能を利用できます。ただし、システムの安定運用のため、技術的な制限や利用量の調整が行われる場合があります。",
        "上限を超える利用が必要な場合、利用者はプランの変更、既存データの整理等により対応するものとします。上限の到達により新規作成や書き出し等ができない場合があります。",
      ],
    },
    {
      heading: "第4条（アカウント登録と管理）",
      body: [
        "アカウント登録を希望する利用者は、正確かつ最新の情報を提供し、登録内容に変更が生じた場合は速やかに更新するものとします。",
        "利用者は、自己のアカウントおよびログイン手段を適切に管理する責任を負います。アカウントの貸与、譲渡、共有等により生じた損害について、当社は責任を負いません。ただし、当社の故意または重大な過失による場合はこの限りではありません。",
        "第三者による不正利用が判明した場合は、速やかに当社へ連絡してください。",
        "当社は、登録情報に虚偽がある場合、本規約に違反した場合、その他本サービスの運営上支障があると判断した場合、アカウントの利用停止や削除等の措置を取ることがあります。",
      ],
    },
    {
      heading: "第5条（料金、支払い、トライアルおよび解約）",
      body: [
        "PROの料金は、月額プランが550円（税込）、年額プランが5,500円（税込）です。料金やプラン内容を変更する場合は、第14条に従って告知します。",
        "月額プランには7日間の無料トライアルが付く場合があります。トライアル期間中に解約しなかった場合、トライアル終了後に月額料金の課金が開始され、以後、解約するまで自動更新されます。トライアル期間中に解約した場合は、課金されません。",
        "年額プランは365日間の利用期間とし、自動更新は行われません。年額プランには無料トライアルはありません。",
        "決済はStripeを通じて行われます。年額プランでは、PayPayによる支払いも利用できる場合があります。利用可能な支払い方法は、申込画面の表示によります。カード情報は決済事業者が保持し、当社は保持しません。",
        "解約は、アプリ内の設定からいつでも行うことができます。解約後も、既に支払済みの利用期間の満了まではPROを利用できる場合があります。申込画面や設定画面に別段の表示がある場合は、その表示によります。",
        "既に課金された当月分の料金および年額プランの残期間に対する日割り計算による返金は行いません。ただし、法令上返金が必要な場合、または当社が別途認める場合はこの限りではありません。",
        "支払いが完了しない場合、PRO機能の利用が停止されることがあります。",
      ],
    },
    {
      heading: "第6条（Global Launchキャンペーン）",
      body: [
        "当社は現在、「Global Launch」キャンペーンとして、全ユーザーに対してPRO相当の機能を無料で開放しています。キャンペーンは2027年3月末までとし、2027年4月から通常の料金体系に戻ります。",
        "キャンペーンが終了した場合、無料アカウントの利用は第3条に定める上限に戻ります。キャンペーン期間中に作成された作品等のデータが上限を超えている場合、その閲覧、編集、書き出し、共有等の一部が制限されることがあります。",
        "キャンペーンの内容、対象および期間は、当社の判断により変更または終了されることがあります。重要な変更を行う場合は、アプリ内等で告知するよう努めます。",
        "キャンペーンによる無料開放は、将来にわたりPRO相当機能を無料で提供することを約束するものではありません。",
      ],
    },
    {
      heading: "第7条（共有リンクと共同編集）",
      body: [
        "共有リンクによる閲覧は、ログインなしで利用できます。共同編集にはログインが必要です。",
        "共有リンクを知る人は、リンクの対象となる作品を閲覧できる場合があります。利用者は、共有する相手および共有する内容を自己の責任で確認し、個人情報や第三者の権利を侵害する情報を含む作品を不用意に共有しないでください。",
        "共同編集では、招待された利用者が作品を編集できる場合があります。利用者は、共同編集者を適切に管理し、不要となったアクセス権は速やかに見直してください。",
        "当社は、共有リンクや共同編集により第三者に情報が開示されたことについて、当社の故意または重大な過失による場合を除き、責任を負いません。",
      ],
    },
    {
      heading: "第8条（コンテンツの権利と責任）",
      body: [
        "利用者が本サービスで作成またはアップロードした作品、名簿、画像、音源その他のコンテンツ（以下「ユーザーコンテンツ」といいます。）に関する権利は、利用者または正当な権利者に帰属します。",
        "利用者は、当社に対し、本サービスの提供、保存、表示、共有、書き出し、バックアップ、不具合対応および改善に必要な範囲で、ユーザーコンテンツを利用する非独占的な権利を無償で許諾するものとします。当社は、この範囲を超えてユーザーコンテンツを利用しません。",
        "利用者は、音楽、画像、振付、肖像、氏名その他の素材について、必要な権利処理を行ったうえで利用するものとします。音楽・画像等の権利に関する責任は利用者が負い、第三者との間に紛争が生じた場合は、利用者の責任と費用で解決するものとします。",
        "利用者は、第三者の個人情報（生徒の氏名、身長、学年等を含みます。）を入力する場合、その取得および利用について必要な同意や権限を有しているものとします。",
      ],
    },
    {
      heading: "第9条（AI機能）",
      body: [
        "AI機能では、AIによる提案、写真の読み取り、名簿の読み取り等のために、OpenAIのAPIが利用されます。AI機能を利用した場合、入力したテキスト、画像、名簿情報等が、処理のためにOpenAIへ送信されることがあります。",
        "AI機能の出力は自動生成によるものであり、正確性、完全性、権利侵害がないことを保証するものではありません。利用者は、出力内容を確認したうえで利用するものとします。",
        "利用者は、AI機能に、法令や第三者の権利を侵害する情報、過度に機密性の高い情報等を入力しないでください。",
        "AI機能は、外部サービスの仕様変更、障害等により、内容が変更され、または利用できなくなる場合があります。",
      ],
    },
    {
      heading: "第10条（禁止事項）",
      body: [
        "利用者は、本サービスの利用にあたり、次の行為をしてはなりません。",
        "（1）法令または公序良俗に違反する行為、犯罪行為に関連する行為",
        "（2）当社、他の利用者または第三者の権利、利益、名誉、プライバシーを侵害する行為",
        "（3）虚偽の情報を登録する行為、第三者になりすます行為、不正にアカウントを利用する行為",
        "（4）本サービスのサーバーやネットワークに過度な負荷をかける行為、不正アクセス、脆弱性の探索、リバースエンジニアリング等、本サービスの運営を妨害する行為",
        "（5）本サービスを、スパム、詐欺、違法な勧誘その他の不正な目的で利用する行為",
        "（6）当社の事前の許可なく、本サービスまたはその一部を再販、再配布、貸与等する行為",
        "（7）その他、当社が合理的に不適切と判断する行為",
        "当社は、禁止事項に該当する行為が確認された場合、事前の通知なく、コンテンツの削除、機能の制限、アカウントの停止または削除等の措置を取ることがあります。",
      ],
    },
    {
      heading: "第11条（未成年の利用）",
      body: [
        "未成年者が本サービスを利用する場合は、保護者等の法定代理人の同意を得たうえで利用してください。有料プランの申込みについても同様です。",
        "学校、教室、団体等で生徒の情報を入力する場合は、その管理者が必要な同意や権限を確認したうえで利用してください。",
      ],
    },
    {
      heading: "第12条（サービスの変更、中断および終了）",
      body: [
        "当社は、利用者への事前の通知なく、本サービスの内容を変更し、または機能の全部もしくは一部を停止することがあります。重要な変更については、可能な範囲で事前に告知するよう努めます。",
        "システムの保守、障害、外部サービスの停止、天災その他の不可抗力により、本サービスの全部または一部が利用できなくなる場合があります。",
        "当社が本サービスを終了する場合は、合理的な期間をもってアプリ内等で告知するよう努めます。終了に伴うデータの取り扱いについては、告知内容によります。利用者は、必要なデータを自己の責任で書き出し、保存してください。",
      ],
    },
    {
      heading: "第13条（免責および責任の制限）",
      body: [
        "当社は、本サービスに事実上または法律上の瑕疵がないこと、特定の目的に適合すること、継続的に利用できることを保証しません。",
        "当社は、利用者が本サービスを利用したこと、または利用できなかったことにより生じた損害について、当社の故意または重大な過失による場合を除き、責任を負いません。",
        "当社が責任を負う場合であっても、その範囲は、通常生じ得る直接の損害に限られ、特別な事情による損害、逸失利益等については責任を負いません。ただし、法令により制限が認められない場合はこの限りではありません。",
        "有料プランに関して当社が損害賠償責任を負う場合、その上限は、当該損害の発生時点からさかのぼって直近12か月間に利用者が当社に支払った金額を上限とします。ただし、当社の故意または重大な過失による場合、および法令により制限が認められない場合はこの限りではありません。",
        "ゲスト利用のデータは端末内に保存されるため、端末の故障、ブラウザのデータ削除等により失われる場合があります。重要なデータは、ログインしてクラウドに保存するか、書き出して保管してください。",
      ],
    },
    {
      heading: "第14条（規約の変更、準拠法、管轄および連絡先）",
      body: [
        "当社は、必要に応じて本規約を変更することがあります。重要な変更を行う場合は、アプリ内、ウェブサイト、メール等により告知します。変更後に本サービスを利用した場合、変更後の規約に同意したものとみなします。",
        "本規約の解釈および適用は、日本法に準拠します。",
        "本サービスに関して当社と利用者との間に紛争が生じた場合、運営者の所在地を管轄する裁判所を第一審の専属的合意管轄裁判所とします。ただし、法令によりこれと異なる定めが認められない場合は、その法令によります。",
        "本規約および本サービスに関するお問い合わせは、interush.info@gmail.com までご連絡ください。運営者に関する事項は、特定商取引法に基づく表記（/legal/tokushoho）をご確認ください。",
      ],
    },
  ],
};

export const TERMS_EN: LegalDoc = {
  title: "Terms of Service",
  updatedLabel: "Effective: December 23, 2026",
  intro:
    "These Terms of Service (the “Terms”) set out the conditions for using “ChoreoCore” (the “Service”), a dance formation and stage-position creation tool provided by MyCrate LLC (the “Company”). Please read these Terms before using the Service. By using the Service, you agree to these Terms. For information about the operator, please see the page under the Act on Specified Commercial Transactions (/legal/tokushoho). This English version is a translation provided for convenience; the Japanese version is the original and prevails in the event of any inconsistency.",
  sections: [
    {
      heading: "1. Application",
      body: [
        "These Terms apply to all relationships between the Company and users in connection with the use of the Service.",
        "Individual explanations, notices, and plan details presented by the Company within the Service form part of these Terms. If there is a conflict between these Terms and an individual explanation, the individual explanation prevails unless otherwise stated.",
        "If you use a third-party service through the Service, that third party’s terms may apply separately.",
      ],
    },
    {
      heading: "2. The Service",
      body: [
        "The Service is a tool that supports the creation of dance stage positions and formations. Its main features include creating positions along a music timeline, using templates, issuing share links, exporting video and PDF files, and AI features such as AI suggestions and reading photos or rosters (the “AI Features”).",
        "The scope of each feature varies depending on the type of use and plan. Features may be changed for improvement or other reasons.",
        "The Service supports creative work and does not guarantee any particular result, evaluation, audience growth, or other outcome.",
      ],
    },
    {
      heading: "3. Types of Use and Plans",
      body: [
        "The Service is available without registration (“Guest Use”), with a free account, and under the paid plan “PRO.”",
        "With Guest Use, you can start creating immediately without registering. Data created through Guest Use is, in principle, stored on your device (in your browser). Saving to the cloud and issuing share links require you to log in. When an action requires login, the Service will endeavor to retain your draft and guide you to log in, but drafts may not be retained depending on your device, browser, or other conditions.",
        "With a free account, cloud storage is limited to 3 works, 10 people per work, 15 cues, and 10 video exports. Formation templates are available without limit on free accounts. Student sharing, co-editing, and AI import are normally PRO features.",
        "With PRO, the limits on the number of works, people, cues, and video exports are unlimited, and student sharing, co-editing, and the AI Features are available. However, technical limits or usage adjustments may be applied to keep the system operating stably.",
        "If you need to use the Service beyond the applicable limits, you must change your plan, organize existing data, or take similar measures. Reaching a limit may prevent new creation, exports, or other actions.",
      ],
    },
    {
      heading: "4. Account Registration and Management",
      body: [
        "If you register an account, you must provide accurate and up-to-date information and promptly update it if it changes.",
        "You are responsible for properly managing your account and login credentials. The Company is not responsible for damage arising from lending, transferring, or sharing your account, except where caused by the Company’s willful misconduct or gross negligence.",
        "If you discover unauthorized use by a third party, please contact the Company promptly.",
        "The Company may suspend or delete an account if the registration information is false, if these Terms are violated, or if the Company determines that continued use would interfere with operation of the Service.",
      ],
    },
    {
      heading: "5. Fees, Payment, Trial, and Cancellation",
      body: [
        "PRO fees are JPY 550 per month (tax included) for the monthly plan and JPY 5,500 (tax included) for the annual plan. Changes to fees or plan details will be announced in accordance with Section 14.",
        "The monthly plan may include a 7-day free trial. If you do not cancel during the trial, billing of the monthly fee will begin after the trial ends, and the plan will automatically renew until cancelled. If you cancel during the trial, you will not be charged.",
        "The annual plan covers a 365-day period and does not automatically renew. The annual plan does not include a free trial.",
        "Payment is processed through Stripe. For the annual plan, payment by PayPay may also be available. Available payment methods are as shown on the sign-up screen. Card information is held by the payment provider, not by the Company.",
        "You may cancel at any time from the settings within the app. After cancellation, you may continue to use PRO until the end of the period already paid for. If a different indication is shown on the sign-up or settings screen, that indication applies.",
        "No refund will be made for the current month already billed or on a pro-rata basis for the remaining period of the annual plan, except where a refund is required by law or the Company separately agrees otherwise.",
        "If payment is not completed, use of PRO features may be suspended.",
      ],
    },
    {
      heading: "6. Global Launch Campaign",
      body: [
        "The Company is currently running a “Global Launch” campaign under which PRO-equivalent features are made available free of charge to all users. The campaign runs through March 31, 2027, and regular pricing applies from April 2027.",
        "When the campaign ends, free accounts will return to the limits set out in Section 3. If works or other data created during the campaign exceed those limits, some viewing, editing, exporting, sharing, or other functions may be restricted.",
        "The content, scope, and period of the campaign may be changed or ended at the Company’s discretion. The Company will endeavor to announce material changes within the app or by other means.",
        "Free access under the campaign is not a promise to provide PRO-equivalent features free of charge in the future.",
      ],
    },
    {
      heading: "7. Share Links and Co-editing",
      body: [
        "Viewing through a share link is available without logging in. Co-editing requires login.",
        "Anyone who knows a share link may be able to view the work to which the link relates. You are responsible for checking whom you share with and what you share, and you must not carelessly share works containing personal information or material that infringes third-party rights.",
        "In co-editing, invited users may be able to edit a work. You must manage co-editors appropriately and promptly review access rights that are no longer needed.",
        "Except where caused by the Company’s willful misconduct or gross negligence, the Company is not responsible for information disclosed to third parties through share links or co-editing.",
      ],
    },
    {
      heading: "8. Rights in Content and Responsibility",
      body: [
        "Rights in works, rosters, images, audio, and other content that you create or upload through the Service (“User Content”) belong to you or the legitimate rights holder.",
        "You grant the Company a non-exclusive, royalty-free license to use User Content to the extent necessary to provide, store, display, share, and export the Service, and for backup, troubleshooting, and improvement. The Company will not use User Content beyond that scope.",
        "You must obtain any necessary rights clearance for music, images, choreography, likenesses, names, and other materials before using them. Responsibility for rights in music, images, and similar materials rests with you, and any dispute with a third party must be resolved at your responsibility and expense.",
        "If you enter third-party personal information (including students’ names, heights, and school grades), you represent that you have the necessary consent and authority to obtain and use it.",
      ],
    },
    {
      heading: "9. AI Features",
      body: [
        "The AI Features use OpenAI’s API for AI suggestions, reading photos, reading rosters, and similar processing. When you use the AI Features, text, images, roster information, and other data you enter may be sent to OpenAI for processing.",
        "Output from the AI Features is automatically generated, and the Company does not guarantee its accuracy, completeness, or that it does not infringe any rights. You must review the output before using it.",
        "You must not enter into the AI Features information that violates laws or third-party rights, highly confidential information, or similar material.",
        "The AI Features may change or become unavailable due to specification changes, failures, or other circumstances of external services.",
      ],
    },
    {
      heading: "10. Prohibited Conduct",
      body: [
        "You must not engage in any of the following conduct when using the Service:",
        "(1) conduct that violates laws or public order and morals, or conduct related to criminal activity;",
        "(2) conduct that infringes the rights, interests, reputation, or privacy of the Company, other users, or third parties;",
        "(3) registering false information, impersonating a third party, or using an account without authorization;",
        "(4) placing an excessive load on the Service’s servers or network, unauthorized access, probing for vulnerabilities, reverse engineering, or other conduct that interferes with operation of the Service;",
        "(5) using the Service for spam, fraud, unlawful solicitation, or other improper purposes;",
        "(6) reselling, redistributing, or lending the Service or any part of it without the Company’s prior permission; or",
        "(7) any other conduct that the Company reasonably determines to be inappropriate.",
        "If prohibited conduct is identified, the Company may, without prior notice, delete content, restrict features, or suspend or delete the account.",
      ],
    },
    {
      heading: "11. Use by Minors",
      body: [
        "Minors must use the Service with the consent of a parent or other legal representative. The same applies to subscribing to a paid plan.",
        "If student information is entered by a school, studio, organization, or similar body, the administrator must confirm that the necessary consent and authority have been obtained before use.",
      ],
    },
    {
      heading: "12. Changes, Suspension, and Termination of the Service",
      body: [
        "The Company may change the content of the Service or suspend all or part of its features without prior notice to users. For material changes, the Company will endeavor to give advance notice where reasonably possible.",
        "All or part of the Service may become unavailable due to system maintenance, failures, suspension of external services, natural disasters, or other force majeure events.",
        "If the Company terminates the Service, it will endeavor to announce the termination within the app or by other means with a reasonable notice period. Handling of data upon termination will be as stated in that announcement. You are responsible for exporting and keeping any data you need.",
      ],
    },
    {
      heading: "13. Disclaimer and Limitation of Liability",
      body: [
        "The Company does not guarantee that the Service is free from factual or legal defects, that it is fit for a particular purpose, or that it will be continuously available.",
        "Except where caused by the Company’s willful misconduct or gross negligence, the Company is not responsible for damage arising from your use of, or inability to use, the Service.",
        "Even where the Company is liable, its liability is limited to direct damage that would ordinarily arise, and the Company is not responsible for damage arising from special circumstances, lost profits, or similar losses, except where such limitation is not permitted by law.",
        "Where the Company is liable for damages in connection with a paid plan, the maximum amount is the amount you paid to the Company during the 12 months immediately preceding the event giving rise to the damage, except in cases of the Company’s willful misconduct or gross negligence or where such limitation is not permitted by law.",
        "Data from Guest Use is stored on your device and may be lost due to device failure, deletion of browser data, or similar events. Please log in and save important data to the cloud, or export and keep it yourself.",
      ],
    },
    {
      heading: "14. Changes to These Terms, Governing Law, Jurisdiction, and Contact",
      body: [
        "The Company may amend these Terms as necessary. Material changes will be announced within the app, on the website, by email, or by other means. If you use the Service after a change, you will be deemed to have agreed to the amended Terms.",
        "These Terms are governed by the laws of Japan.",
        "Any dispute between the Company and a user in connection with the Service will be subject to the exclusive jurisdiction of the court having jurisdiction over the location of the operator as the court of first instance, except where applicable law does not permit otherwise.",
        "For inquiries about these Terms and the Service, please contact interush.info@gmail.com. For information about the operator, please see the page under the Act on Specified Commercial Transactions (/legal/tokushoho).",
      ],
    },
  ],
};

export const PRIVACY_JA: LegalDoc = {
  title: "プライバシーポリシー",
  updatedLabel: "制定日：2026年12月23日",
  intro:
    "MyCrate合同会社（以下「当社」といいます。）は、ダンスの立ち位置・フォーメーション制作ツール「ChoreoCore」（以下「本サービス」といいます。）における利用者情報の取り扱いについて、以下のとおりプライバシーポリシー（以下「本ポリシー」といいます。）を定めます。運営者に関する事項は、特定商取引法に基づく表記（/legal/tokushoho）をご確認ください。",
  sections: [
    {
      heading: "第1条（運営者と連絡先）",
      body: [
        "本サービスの運営者は、MyCrate合同会社（代表者：酒井武、所在地：新潟県上越市岩木2452、電話番号：090-2669-9610）です。",
        "本ポリシーおよび個人情報の取り扱いに関するお問い合わせは、interush.info@gmail.com までご連絡ください。",
      ],
    },
    {
      heading: "第2条（取得する情報）",
      body: [
        "当社は、本サービスの提供にあたり、次の情報を取得することがあります。",
        "（1）アカウント情報：メールアドレス、Googleログインを利用した場合の基本プロフィール情報（氏名、メールアドレス、プロフィール画像等）",
        "（2）作品データ：利用者が作成した立ち位置・フォーメーション、キュー、雛形の利用内容等。名簿の名前、身長、学年等が含まれる場合があります。",
        "（3）アップロードされた音源・画像：音楽タイムラインやAI機能等のために利用者がアップロードしたファイル",
        "（4）課金状態に関する情報：プランの種類、契約・解約の状態、支払いの成否等。クレジットカード情報は決済事業者であるStripeが保持し、当社は保持しません。",
        "（5）利用状況・端末情報：アクセスログ、IPアドレス、ブラウザや端末に関する情報、操作履歴、エラーログ等",
        "ゲスト利用で作成したデータは、原則として利用者の端末内（ブラウザ）に保存され、ログインしてクラウドへ保存する操作等を行わない限り、当社のサーバーへ送信されません。ただし、AI機能等、サーバーでの処理が必要な機能を利用した場合は、その処理に必要なデータが送信されます。",
      ],
    },
    {
      heading: "第3条（利用目的）",
      body: [
        "当社は、取得した情報を次の目的で利用します。",
        "（1）本サービスの提供、本人確認、ログインの維持、作品の保存・表示・共有・書き出しのため",
        "（2）有料プランの申込み、課金、解約、契約状態の管理のため",
        "（3）AI機能による提案、写真・名簿の読み取り等の処理のため",
        "（4）お問い合わせへの対応、重要なお知らせの送付のため",
        "（5）不正利用の防止、セキュリティの確保、障害対応のため",
        "（6）本サービスの品質維持および改善、利用状況の把握のため",
        "（7）法令に基づく対応のため",
        "当社は、取得した情報を、上記の目的の範囲を超えて利用しません。新たな目的で利用する必要が生じた場合は、法令に従い、必要な手続きを行います。",
      ],
    },
    {
      heading: "第4条（外部サービスの利用）",
      body: [
        "当社は、本サービスの提供のため、次の外部サービスを利用し、必要な範囲で情報を委託し、または送信します。",
        "（1）Supabase：認証、データベース、ストレージ（作品データ、アップロードファイル等の保存）",
        "（2）Stripe：決済処理（年額プランでPayPayを利用する場合は、その決済処理を含みます。）",
        "（3）Vercel：本サービスのホスティング",
        "（4）Google：Googleログインによる認証",
        "（5）OpenAI：AI提案、写真・名簿の読み取り等のAI処理。AI機能を利用した場合、入力したテキスト、画像、名簿情報等が処理のためにOpenAIへ送信されることがあります。",
        "当社は、外部サービスの選定および利用にあたり、適切な管理に努めます。各外部サービスにおける情報の取り扱いは、それぞれのプライバシーポリシー等によります。",
        "当社は、Google Analytics等の解析ツールを使用していません。",
      ],
    },
    {
      heading: "第5条（第三者提供）",
      body: [
        "当社は、次の場合を除き、利用者の個人情報を第三者に提供しません。",
        "（1）利用者本人の同意がある場合",
        "（2）法令に基づく場合、または人の生命、身体、財産の保護のために必要であり、本人の同意を得ることが困難な場合",
        "（3）本サービスの提供に必要な範囲で、第4条に定める外部サービスへ委託または送信する場合",
        "（4）利用者が共有リンクや共同編集等により、自己の判断で情報を共有した場合",
        "共有リンクを知る人は、リンクの対象となる作品を閲覧できる場合があります。共有する内容に個人情報が含まれていないか、利用者ご自身でご確認ください。",
      ],
    },
    {
      heading: "第6条（Cookieおよびローカルストレージ）",
      body: [
        "本サービスは、ログイン状態の維持、言語設定の保存、下書きやオフライン利用のためのデータ保存、PWA（プログレッシブウェブアプリ）のキャッシュ等のために、Cookieおよびブラウザのローカルストレージ等を使用します。",
        "当社は、広告目的の追跡のためにCookie等を使用しません。",
        "ブラウザの設定によりCookie等を無効化または削除できますが、その場合、ログインの維持や下書きの保存等、一部の機能が正常に動作しないことがあります。ゲスト利用のデータは端末内に保存されるため、ブラウザのデータを削除すると失われる場合があります。",
      ],
    },
    {
      heading: "第7条（安全管理）",
      body: [
        "当社は、取得した情報への不正アクセス、漏えい、滅失、毀損等を防止するため、アクセス制御、通信の暗号化、外部サービスのセキュリティ機能の活用等、合理的な安全管理措置を講じるよう努めます。",
        "利用者においても、パスワードやログイン手段を適切に管理し、共有リンクや共同編集の相手を慎重に選ぶ等、情報の保護にご協力ください。",
      ],
    },
    {
      heading: "第8条（開示、訂正、削除等の請求）",
      body: [
        "利用者は、当社が保有する自己の個人情報について、開示、訂正、追加、削除、利用停止等を請求することができます。請求は、interush.info@gmail.com までご連絡ください。",
        "当社は、請求者が本人であることを確認したうえで、法令に従い、合理的な期間内に対応します。法令上の理由等により請求に応じられない場合は、その理由を説明するよう努めます。",
        "アカウント情報や作品データの多くは、アプリ内の設定や編集画面から利用者ご自身で確認、修正、削除できます。",
      ],
    },
    {
      heading: "第9条（保存期間、退会時の削除）",
      body: [
        "当社は、利用目的の達成に必要な期間、取得した情報を保存します。",
        "利用者が退会した場合、またはアカウントの削除を請求し当社がこれに応じた場合、当社は、法令により保存が必要な情報およびバックアップに残る情報を除き、合理的な期間内に当該利用者の個人情報および作品データを削除します。バックアップ内の情報は、通常のバックアップ更新の過程で順次削除されます。",
        "課金に関する記録等、法令や会計処理のために保存が必要な情報は、必要な期間保存した後、削除します。",
        "共有リンクを通じて第三者が既に閲覧、保存した情報や、利用者が書き出して第三者へ渡したデータについては、当社では削除できません。",
      ],
    },
    {
      heading: "第10条（未成年の情報）",
      body: [
        "未成年者が本サービスを利用する場合は、保護者等の法定代理人の同意を得たうえで利用してください。",
        "学校、教室、団体等が生徒の氏名、身長、学年等の情報を入力する場合は、その管理者が、保護者等から必要な同意を得るなど、適切な権限に基づいて行ってください。当社は、入力された情報について、入力者が必要な同意や権限を有しているものとして取り扱います。",
        "保護者等から未成年者の情報に関する開示、削除等の請求があった場合は、本人確認および関係の確認を行ったうえで、法令に従って対応します。",
      ],
    },
    {
      heading: "第11条（本ポリシーの変更）",
      body: [
        "当社は、法令の改正、本サービスの内容変更等に応じて、本ポリシーを変更することがあります。",
        "重要な変更を行う場合は、アプリ内、ウェブサイト、メール等により告知します。変更後の本ポリシーは、告知において定めた時点から適用されます。",
      ],
    },
    {
      heading: "第12条（お問い合わせ）",
      body: [
        "本ポリシーおよび個人情報の取り扱いに関するお問い合わせ、開示・訂正・削除等の請求は、interush.info@gmail.com までご連絡ください。",
        "運営者に関する事項は、特定商取引法に基づく表記（/legal/tokushoho）をご確認ください。",
      ],
    },
  ],
};

export const PRIVACY_EN: LegalDoc = {
  title: "Privacy Policy",
  updatedLabel: "Effective: December 23, 2026",
  intro:
    "MyCrate LLC (the “Company”) sets out this Privacy Policy (the “Policy”) regarding the handling of user information in “ChoreoCore” (the “Service”), a dance formation and stage-position creation tool. For information about the operator, please see the page under the Act on Specified Commercial Transactions (/legal/tokushoho). This English version is a translation provided for convenience; the Japanese version is the original and prevails in the event of any inconsistency.",
  sections: [
    {
      heading: "1. Operator and Contact",
      body: [
        "The operator of the Service is MyCrate LLC (Representative: Takeshi Sakai; Address: 2452 Iwaki, Joetsu, Niigata, Japan; Phone: +81-90-2669-9610).",
        "For inquiries about this Policy and the handling of personal information, please contact interush.info@gmail.com.",
      ],
    },
    {
      heading: "2. Information We Collect",
      body: [
        "In providing the Service, the Company may collect the following information:",
        "(1) Account information: your email address and, if you use Google sign-in, basic profile information (such as your name, email address, and profile image);",
        "(2) Work data: stage positions, formations, cues, template usage, and similar data you create, which may include roster names, heights, school grades, and similar information;",
        "(3) Uploaded audio and images: files you upload for the music timeline, AI Features, or other purposes;",
        "(4) Billing-status information: plan type, subscription and cancellation status, payment success or failure, and similar information. Credit card information is held by Stripe, the payment provider, and is not held by the Company; and",
        "(5) Usage and device information: access logs, IP address, browser and device information, operation history, error logs, and similar information.",
        "Data created through Guest Use is, in principle, stored on your device (in your browser) and is not sent to the Company’s servers unless you log in and save it to the cloud or take a similar action. However, if you use a feature that requires server processing, such as the AI Features, the data necessary for that processing will be sent.",
      ],
    },
    {
      heading: "3. Purposes of Use",
      body: [
        "The Company uses the information it collects for the following purposes:",
        "(1) providing the Service, verifying identity, maintaining login sessions, and saving, displaying, sharing, and exporting works;",
        "(2) processing paid-plan subscriptions, billing, cancellations, and managing contract status;",
        "(3) processing AI suggestions, reading photos and rosters, and other AI Features;",
        "(4) responding to inquiries and sending important notices;",
        "(5) preventing unauthorized use, ensuring security, and responding to failures;",
        "(6) maintaining and improving the quality of the Service and understanding usage; and",
        "(7) responding as required by law.",
        "The Company will not use collected information beyond the scope of the purposes above. If it becomes necessary to use information for a new purpose, the Company will take the procedures required by law.",
      ],
    },
    {
      heading: "4. Use of External Services",
      body: [
        "To provide the Service, the Company uses the following external services and entrusts or sends information to them to the extent necessary:",
        "(1) Supabase: authentication, database, and storage (including work data and uploaded files);",
        "(2) Stripe: payment processing (including PayPay payment processing where PayPay is used for the annual plan);",
        "(3) Vercel: hosting of the Service;",
        "(4) Google: authentication through Google sign-in; and",
        "(5) OpenAI: AI processing such as AI suggestions and reading photos and rosters. When you use the AI Features, text, images, roster information, and other data you enter may be sent to OpenAI for processing.",
        "The Company endeavors to manage the selection and use of external services appropriately. Handling of information by each external service is governed by that service’s privacy policy and similar documents.",
        "The Company does not use analytics tools such as Google Analytics.",
      ],
    },
    {
      heading: "5. Disclosure to Third Parties",
      body: [
        "The Company will not provide users’ personal information to third parties except in the following cases:",
        "(1) where the user has given consent;",
        "(2) where required by law, or where necessary to protect a person’s life, body, or property and it is difficult to obtain the user’s consent;",
        "(3) where information is entrusted or sent to the external services listed in Section 4 to the extent necessary to provide the Service; or",
        "(4) where the user shares information at their own discretion through share links, co-editing, or similar means.",
        "Anyone who knows a share link may be able to view the work to which the link relates. Please check for yourself whether the content you share contains personal information.",
      ],
    },
    {
      heading: "6. Cookies and Local Storage",
      body: [
        "The Service uses cookies, browser local storage, and similar technologies to maintain login sessions, save language settings, store drafts and data for offline use, cache the PWA (Progressive Web App), and for similar purposes.",
        "The Company does not use cookies or similar technologies for advertising tracking.",
        "You can disable or delete cookies and similar data through your browser settings, but some features, such as maintaining your login session or saving drafts, may then not work properly. Because Guest Use data is stored on your device, it may be lost if you delete your browser data.",
      ],
    },
    {
      heading: "7. Security Management",
      body: [
        "The Company endeavors to take reasonable security measures, such as access control, encrypted communications, and use of external services’ security features, to prevent unauthorized access to, and leakage, loss, or damage of, collected information.",
        "Please also cooperate in protecting information by properly managing your password and login credentials and by carefully choosing whom you share links with and invite as co-editors.",
      ],
    },
    {
      heading: "8. Requests for Disclosure, Correction, Deletion, and Similar Actions",
      body: [
        "You may request disclosure, correction, addition, deletion, suspension of use, or similar actions regarding your personal information held by the Company. Please send requests to interush.info@gmail.com.",
        "After confirming that the requester is the relevant person, the Company will respond within a reasonable period in accordance with applicable law. If the Company cannot comply with a request for legal or other reasons, it will endeavor to explain the reason.",
        "Much of your account information and work data can be checked, corrected, and deleted by you directly from the settings and editing screens within the app.",
      ],
    },
    {
      heading: "9. Retention Period and Deletion upon Withdrawal",
      body: [
        "The Company retains collected information for the period necessary to achieve the purposes of use.",
        "If you withdraw from the Service, or request deletion of your account and the Company complies with that request, the Company will delete your personal information and work data within a reasonable period, except for information that must be retained by law and information remaining in backups. Information in backups will be deleted in sequence through the normal backup update process.",
        "Billing records and other information that must be retained for legal or accounting purposes will be deleted after the necessary retention period.",
        "The Company cannot delete information that third parties have already viewed or saved through share links, or data that you have exported and passed to third parties.",
      ],
    },
    {
      heading: "10. Information about Minors",
      body: [
        "Minors must use the Service with the consent of a parent or other legal representative.",
        "If a school, studio, organization, or similar body enters students’ names, heights, school grades, or similar information, its administrator must do so based on appropriate authority, such as obtaining the necessary consent from parents or guardians. The Company treats entered information on the basis that the person entering it has the necessary consent and authority.",
        "If a parent or guardian requests disclosure, deletion, or similar action regarding a minor’s information, the Company will verify identity and the relevant relationship and respond in accordance with applicable law.",
      ],
    },
    {
      heading: "11. Changes to This Policy",
      body: [
        "The Company may amend this Policy in response to legal amendments, changes to the Service, or other circumstances.",
        "Material changes will be announced within the app, on the website, by email, or by other means. The amended Policy will apply from the time stated in the announcement.",
      ],
    },
    {
      heading: "12. Contact",
      body: [
        "For inquiries about this Policy and the handling of personal information, and for requests for disclosure, correction, deletion, or similar actions, please contact interush.info@gmail.com.",
        "For information about the operator, please see the page under the Act on Specified Commercial Transactions (/legal/tokushoho).",
      ],
    },
  ],
};
