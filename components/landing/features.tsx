import { 
  IconCloud, 
  IconChartBar, 
  IconShoppingCart, 
  IconUsers, 
  IconDevices, 
  IconLock,
  IconCreditCard,
  IconRefresh,
  IconHeadset
} from "@tabler/icons-react"

const features = [
  {
    icon: IconCloud,
    title: "Cloud-Based Solution",
    description: "Access your business data anywhere, anytime. Our cloud infrastructure ensures your data is always secure and accessible.",
  },
  {
    icon: IconChartBar,
    title: "Advanced Analytics",
    description: "Gain deep insights into sales trends, inventory levels, and customer behavior with real-time reporting and analytics.",
  },
  {
    icon: IconShoppingCart,
    title: "Inventory Management",
    description: "Track stock levels, set reorder points, and manage suppliers efficiently. Never run out of your bestselling items.",
  },
  {
    icon: IconUsers,
    title: "Customer Management",
    description: "Build lasting relationships with integrated CRM. Track purchase history, preferences, and loyalty programs.",
  },
  {
    icon: IconDevices,
    title: "Multi-Device Support",
    description: "Works seamlessly on tablets, smartphones, and desktops. Your team can work from any device they prefer.",
  },
  {
    icon: IconLock,
    title: "Enterprise Security",
    description: "Bank-level encryption and secure payment processing. Your data and your customers' information is protected.",
  },
  {
    icon: IconCreditCard,
    title: "Payment Flexibility",
    description: "Accept all payment methods - cash, cards, mobile payments, and more. Integrated with major payment processors.",
  },
  {
    icon: IconRefresh,
    title: "Automatic Updates",
    description: "Always have the latest features and security patches. No manual updates or maintenance required.",
  },
  {
    icon: IconHeadset,
    title: "24/7 Support",
    description: "Our dedicated support team is always available to help. Get assistance via chat, email, or phone anytime.",
  },
]

export function Features() {
  return (
    <section id="features" className="py-20 bg-muted/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
            Everything You Need to Succeed
          </h2>
          <p className="text-xl text-muted-foreground">
            Powerful features designed to streamline your operations and grow your business
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div
              key={index}
              className="bg-background p-6 rounded-lg border hover:shadow-lg transition-shadow"
            >
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                <feature.icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>

        {/* Stats Section */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          <div>
            <div className="text-4xl font-bold text-primary mb-2">10K+</div>
            <div className="text-muted-foreground">Active Users</div>
          </div>
          <div>
            <div className="text-4xl font-bold text-primary mb-2">99.9%</div>
            <div className="text-muted-foreground">Uptime</div>
          </div>
          <div>
            <div className="text-4xl font-bold text-primary mb-2">50+</div>
            <div className="text-muted-foreground">Countries</div>
          </div>
          <div>
            <div className="text-4xl font-bold text-primary mb-2">24/7</div>
            <div className="text-muted-foreground">Support</div>
          </div>
        </div>
      </div>
    </section>
  )
}
